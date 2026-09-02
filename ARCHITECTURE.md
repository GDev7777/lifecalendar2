# Architecture

Life Calendar is a Next.js App Router service whose product is a **generated PNG**, not a multi-page UI. Clients (typically an iOS Shortcut that sets a lock-screen wallpaper) request `/api/life` with a birthday and screen size; the Edge handler computes life-progress math and returns an image via `@vercel/og`.

The homepage (`/`) is a stub and is not part of the wallpaper flow.

## High-level view

```
┌─────────────┐     GET /api/life?birthday=…     ┌──────────────────────────┐
│  iOS Shortcut│ ──────────────────────────────► │  Next.js Edge Route      │
│  / browser   │                                 │  src/app/api/life/route  │
└─────────────┘                                 │                          │
       ▲                                        │  1. Parse query params    │
       │ PNG                                    │  2. GMT+7 date math       │
       │                                        │  3. Build SVG grids       │
       └────────────────────────────────────────│  4. ImageResponse (Satori)│
                                                └──────────────────────────┘
```

There is no database, auth, or background job. All state is derived from the request clock plus query parameters.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 App Router |
| Language | TypeScript (strict) |
| Image generation | `@vercel/og` (`ImageResponse`) on the **Edge** runtime |
| Styling (app shell) | Tailwind CSS v4 |
| Hosting target | Vercel Edge (or any Next.js host that supports Edge + OG) |

`next.config.ts` is empty; no custom rewrites, images config, or headers live there. Cache and image size are set on the `ImageResponse` itself.

## Directory layout

```
lifecalendar2/
├── src/app/
│   ├── layout.tsx          # HTML shell, metadata (still default Next.js copy)
│   ├── page.tsx            # Placeholder home page
│   ├── globals.css         # Tailwind import only
│   └── api/life/route.tsx  # Entire wallpaper pipeline
├── next.config.ts
├── package.json
└── README.md
```

All domain logic lives in a single file: `src/app/api/life/route.tsx`.

## Request flow

1. Client issues `GET /api/life` with query parameters.
2. Edge handler reads params. Missing `birthday` → `400`. Any thrown error → `500`.
3. Birthday and “now” are converted into age, days lived, days remaining, and day-of-year using a hardcoded **GMT+7** offset.
4. Two SVG grids are built in memory (lifetime split-circles, current-year dots).
5. JSX + inline styles are passed to `ImageResponse`, which Satori rasterizes to PNG.
6. Response headers disable caching so a daily Shortcut fetch always gets a new image.

## API contract

**Route:** `GET /api/life`  
**Runtime:** `export const runtime = 'edge'`

| Parameter | Required | Default | Meaning |
| --- | --- | --- | --- |
| `birthday` | yes | — | `YYYY-MM-DD` |
| `width` | no | `1170` | Output PNG width (px) |
| `height` | no | `2532` | Output PNG height (px) |
| `life` | no | `80` | Life expectancy in years |

Example:

```
/api/life?birthday=1990-01-15&width=1170&height=2532&life=80
```

## Time model

The handler does **not** use `Intl` or `Asia/Bangkok`. It adds seven hours to `Date.now()` and then reads UTC calendar fields from that shifted instant:

```
bangkokTimeMs = Date.now() + 7 * 60 * 60 * 1000
```

Derived values:

- **Age** — year difference, decremented if the birthday has not occurred yet this calendar year.
- **Days lived / days left** — `(now − birthday) / 86400000` vs `life × 365.25`.
- **Day of year** — days since `Date.UTC(nowYear, 0, 1)`, leap-year aware (365 vs 366).

The wallpaper therefore rolls over at midnight **GMT+7**, not UTC.

## Image composition

`ImageResponse` renders a full-bleed dark canvas (`#111111`). Content sits in a **fixed bounding box** (`top: 1000`, `left: 60`, `1050×1150`) so the grids fall in the lower half of a typical iPhone lock screen, below the clock.

Three stacked blocks:

1. **Lifetime** — “You have N days left” plus a battery-style bar, then a 10×4 grid of **split circles**. Each circle is two years (`40` cells × 2 = 80 years). Past years are filled white, the current year is orange, future years are outlined and dim.
2. **Quote** — static “Rest | Reset | Restart | Refocus” copy.
3. **Current year** — “You have N days left in this year” plus a 15-column circle grid, one cell per day of the year.

Colors are constants in the route (`accent`, `dim`, `orange`, `green`). Layout uses flexbox + SVG; Satori does not support the full CSS/HTML surface, which is why the route uses inline styles and SVG paths rather than Tailwind classes.

## Caching

The PNG is returned with:

```
Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate
Pragma: no-cache
Expires: 0
```

That matches the intended Shortcut usage: fetch every morning and get today’s grid, not a CDN-cached yesterday.

## What is not in the architecture

- No persistence, user accounts, or config UI — birthday and size are always on the URL.
- No timezone picker — GMT+7 is hardcoded.
- No shared modules — date math, SVG, and layout are all inline in the route.
- The App Router page is unused by the wallpaper client.

## Local vs production

| Command | Role |
| --- | --- |
| `npm run dev` | Next.js dev server; hit `/api/life?...` in a browser to see the PNG |
| `npm run build` / `npm start` | Production Node server |
| Deploy to Vercel | Edge execution for `ImageResponse` |

The browser home page is irrelevant to verifying the product. The verification path is the image URL itself.
