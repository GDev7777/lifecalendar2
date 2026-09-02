# Architecture

Life Calendar is a Next.js 16 App Router app whose product is a PNG. `GET /api/life` renders a lock-screen wallpaper with `@vercel/og` (satori + resvg) on the Edge runtime. `/settings` is a client-side editor that produces the URL the phone fetches. Two small Node route handlers write to Vercel Blob. Nothing else exists: no database, no auth provider, no cron, no third-party API.

## Directory tree

```
lifecalendar2/
├── .env.example                 # both env vars, both optional
├── .gitignore                   # ignores .env*, keeps .env.example
├── eslint.config.mjs            # eslint-config-next core-web-vitals + typescript
├── postcss.config.mjs           # @tailwindcss/postcss
├── next.config.ts               # poweredByHeader off, security headers for every route
├── package.json                 # next 16.1.6, @vercel/og ^0.11.1, @vercel/blob ^2.8.0 (0.11.1 / 2.8.0 installed); "test" script
├── package-lock.json
├── tsconfig.json                # allowImportingTsExtensions: true (so the build accepts the .ts imports node --test needs)
├── Plan.md                      # original planning notes, historical
├── public/
│   ├── demo/noise.svg           # grain tile used by the editor preview (the PNG inlines its own copy)
│   └── fonts/Geist-Regular.ttf  # editor preview font, SIL OFL; LICENSE.txt alongside
└── src/
    ├── app/
    │   ├── layout.tsx           # metadata.robots noindex; viewport.themeColor
    │   ├── page.tsx             # redirect("/settings")
    │   ├── error.tsx            # "Try again" / "Reset saved layout" (clears localStorage)
    │   ├── robots.ts            # disallow /
    │   ├── globals.css          # tailwind + @font-face WallpaperSans
    │   ├── settings/
    │   │   ├── page.tsx         # renders <Editor />
    │   │   ├── Editor.tsx       # the editor (client component)
    │   │   └── LinksPanel.tsx   # links, copy buttons, iOS Shortcut steps
    │   └── api/
    │       ├── life/route.tsx   # GET, edge: the wallpaper PNG
    │       ├── config/route.ts  # POST/GET, nodejs: cloud config save/load
    │       └── bg/route.ts      # POST, nodejs: photo upload
    └── lib/
        ├── config.ts            # WallpaperConfig, normalizeConfig, allowlists, URL builders
        ├── time.ts              # LifeStats, computeLifeStats, secondsUntilNextMidnight, isBirthday
        ├── cloud-server.ts      # server-only: Blob put/get, key gates, hashing
        ├── resolve-bg.ts        # fetches a Blob photo into a data: URI for satori
        ├── compose.tsx          # ComposedWallpaper: bg, glass, widgets
        ├── widgets.tsx          # the six widgets and their variants
        ├── legacy-wallpaper.tsx # the original stacked layout
        ├── compress-image.ts    # browser-side resize to JPEG
        ├── quotes.ts            # QUOTES list, quoteOfTheDay(dayIndex)
        ├── theme.ts             # five colours
        ├── config.test.ts
        └── time.test.ts
```

## The config

`WallpaperConfig` (`src/lib/config.ts`) is the only data model:

```
birthday: "YYYY-MM-DD"    life: 1..120 years     tz: minutes east of UTC (-720..840)
width/height: px (200..2000 x 200..4000)
bg: demo id ("/demo/night.svg" etc.) or https://*.public.blob.vercel-storage.com/...
bgScale 1..3, bgX/bgY 0..100 (percent)
glass: { on, x, y, w, h, radius, opacity, noise }
widgets: [{ id, variant, x, y, z }]   (one entry per widget id, x/y in percent)
```

`normalizeConfig(anything)` never throws and is the single coercion point. Every place that accepts a config from outside (URL, localStorage, Blob, request body) runs it. It clamps numbers, drops unknown widgets, repairs variants, replaces any `bg` that fails `isBgPath` with the default demo, and blanks an invalid birthday. `num()` exists because `Number(x) || d` turned a legitimate 0 into the default; do not reintroduce that idiom.

Where a config lives:

| Place | Key / path | Written by |
| --- | --- | --- |
| URL | `?c=<base64url JSON>` (`encodeConfig` / `decodeConfig`) | `wallpaperUrl()` in the editor |
| Browser | `localStorage["lifecalendar-config"]` (plus `-snap`, `-cloud`, `-upload-key`) | the editor, on every change |
| Blob | `configs/<id>.json` | `POST /api/config` |

## Request flow: `GET /api/life` (`src/app/api/life/route.tsx`, edge)

Dispatch order is `u`, then `c`, then legacy `birthday`, else 400.

1. **Cloud (`?u=<id>`)**: `isCloudId` or 400. No `BLOB_READ_WRITE_TOKEN` → 501. `get("configs/<id>.json")` from `@vercel/blob`; missing or non-200 → 404; body over 64 KB → treated as missing. Parse, take `.config`, `normalizeConfig`. No birthday → 400. Render `ComposedWallpaper`.
2. **Stateless (`?c=`)**: `decodeConfig` (returns null for garbage or no birthday) or 400. Render `ComposedWallpaper`.
3. **Legacy (`?birthday=`)**: `isBirthday` or 400. `width`, `height`, `life`, `tz` go through `normalizeConfig` so the clamps are shared. Render `LegacyWallpaper` (fixed layout, ignores bg/glass/widgets).

For modes 1 and 2, if `config.bg` is a Blob URL, `resolveBackground` fetches it into a `data:` URI first; an empty result renders with `bg: ""`, which `compose.tsx` paints as the solid theme colour. A missing photo is never a 500.

`computeLifeStats(birthday, life, Date.now(), tz)` supplies the numbers. Everything is inside one `try`; the catch logs and returns a plain-text 500.

### Render pipeline

`renderPng` does `await new ImageResponse(tree, { width, height }).arrayBuffer()` and wraps the bytes in a fresh `Response`. Buffering matters: `ImageResponse` streams, so a satori throw mid-render would otherwise ship a truncated body with a 200 status. Buffered, it becomes a catchable error.

`resolve-bg.ts` is the only outbound fetch in our code (`@vercel/og` itself carries a Google Fonts loader and an emoji loader on jsdelivr, which satori calls only for glyphs the bundled Geist lacks; the quote list is all Latin, so this should never fire, but nothing disables it) and is deliberately narrow: refuse anything that is not `isBlobUrl`; `redirect: "error"`; `AbortSignal.timeout(5000)`; reject by `content-length` if declared over `MAX_BG_BYTES` (4 MB), then stream with a running total and cancel the moment it passes the cap; sniff magic bytes and accept only JPEG and PNG (WebP is excluded because satori's data-URI path throws on it); base64 via chunked `btoa` because there is no `Buffer` on the Edge.

`compose.tsx` layers, back to front:

1. `BackgroundLayer`: a demo id paints a `linear-gradient`; a value matching `isImageBg` (`/^(https?:|data:)/i`, so `http:` matches too, although `normalizeConfig` never lets one through) is an `<img>` with `objectFit: cover`; anything else is a solid `theme.bg`. The frame is `bgScale * 100%` wide/high, offset so `bgX`/`bgY` are the centre.
2. `GlassFilter` (skipped when `glass.on` is false): an absolutely positioned div with `borderRadius` and `overflow: hidden`. Satori has no `backdrop-filter`, so the blur is faked: inside the clipped div a second copy of `BackgroundLayer` is rendered, sized `100 / glass.w * 100`% by `100 / glass.h * 100`% and offset by `-(glass.x / glass.w) * 100`% / `-(glass.y / glass.h) * 100`%, so it lines up exactly with the canvas underneath, with `filter: blur(10 + opacity * 20 px)`. This copy is only rendered when the bg is an image; blurring a gradient changes nothing and resvg seams gradient patterns under a filter. On top: a white tint at `opacity * 0.18` with an inset `boxShadow` border, then a noise tile (`public/demo/noise.svg` inlined as a base64 SVG, `backgroundSize` 180 px, `opacity: noise`).
3. Widgets, sorted by `z`, each in an absolutely positioned div at `x%`/`y%`.

### Satori constraints that shape the widget code

Every `<div>` with more than one child carries `display: flex`. No `backdrop-filter`, no `mix-blend-mode` (the editor uses both; the PNG approximates). Grids are inline `<svg>` with `<circle>`, `<path>` and `<rect>`, not CSS grid. `toLocaleString("en-US")` everywhere, so number formatting does not depend on the runtime's default locale. `ImageResponse` is called without a `fonts` option, so only the bundled Geist Regular 400 is available; the `fontWeight` and `fontStyle` declarations in `widgets.tsx` are inert and left in place so they become live if fonts are ever added.

### Caching

`cacheHeaders(tz)` sets exactly four lowercase headers on every PNG:

```
cache-control:            public, max-age=0, must-revalidate
cdn-cache-control:        public, s-maxage=<ttl>
vercel-cdn-cache-control: public, s-maxage=<ttl>
x-robots-tag:             noindex, noimageindex
```

`ttl = secondsUntilNextMidnight(config.tz)`, never below 60. The browser (and the Shortcut) always revalidates; Vercel's CDN serves the cached PNG until local midnight, then re-renders. There is no `stale-while-revalidate`: a once-a-day client would be handed yesterday's image and trigger the refresh only after it had already set the wallpaper.

Keys are lowercase on purpose. `@vercel/og` sets a lowercase `cache-control` default (`public, immutable, no-transform, max-age=31536000` in production) and spreads `options.headers` over it. A capitalised `Cache-Control` would be a second key that appends instead of replacing, and the one-year immutable header would ship. The route no longer passes headers to `ImageResponse`, but the rule is kept so nobody reintroduces the bug.

In `u` mode the 404 (no such id) and the 400 (saved config has no birthday) carry `s-maxage=60` (`ERROR_CACHE`), so a bot or a broken Shortcut hammering a dead id costs one Blob read per minute rather than per request. Other errors are uncached.

## Cloud storage (`src/lib/cloud-server.ts`)

Server-only; it imports `node:crypto` and `@vercel/blob`. Never import it from a client component or from a lib module the editor uses (`server-only` is not installed, so nothing enforces this).

Blob layout, both written with `{ access: "public", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 }`:

- `configs/<id>.json`: `{ "v": 1, "editKeyHash": "<sha256 hex>", "config": <WallpaperConfig> }`, `contentType: application/json`.
- `bg/<id>.jpg`: the user's one photo, `contentType: image/jpeg`.

Fixed names plus overwrite mean a friend owns exactly two objects forever; there is nothing to garbage-collect. `cacheControlMaxAge: 60` is the smallest value `@vercel/blob` accepts (its docs: defaults to one month, cannot be set lower than one minute), so it is the floor, not a tuning choice; it keeps the Blob CDN from holding an old photo or config for a month after an overwrite, and the next PNG render after local midnight sees the new version.

Both objects are public. `access: "public"` is the only mode used, and the paths are derived from the wallpaper id, so anyone holding a `?u=<id>` link plus the store hostname (`<store>.public.blob.vercel-storage.com`, visible in every photo URL and therefore inside any stateless link that uses a photo) can fetch `configs/<id>.json`, which holds the full config including the birthday and the `editKeyHash`, and `bg/<id>.jpg`. The hash does not give away the edit key, so this exposes data, not write access. README says the same in plain words.

`id` is `randomBytes(16)` base64url (22 chars), `editKey` is `randomBytes(24)` base64url (32 chars). Only the sha256 of the edit key is stored. `parseConfigDoc` rejects any document whose `editKeyHash` is not 64 hex chars and re-normalizes `config` on every read.

### The write gate

Two independent checks, both timing-safe (`safeEqual` compares byte lengths first because `timingSafeEqual` throws on unequal buffers):

1. `gateWrite(req)`: 501 if `BLOB_READ_WRITE_TOKEN` or `UPLOAD_KEY` is unset; 401 if the `x-upload-key` header is missing or does not equal `UPLOAD_KEY`. The shared key is what stops strangers from filling the Blob store.
2. `editKeyMatches(editKey, editKeyHash)`: sha256 of the supplied key against the stored hash. This is what stops one friend from overwriting another's layout or photo.

Route contracts:

- `POST /api/config` (`src/app/api/config/route.ts`): body `{ config, id?, editKey? }`, capped at 64 KB by `content-length` and again after reading (413 "Layout is too large" either way). `config` is normalized; no birthday → 400. No `id` → create (new id and key, returns `{ id, editKey }`). With `id` → both must validate (400), the doc must exist (404), the key must match (403), then the doc is rewritten with the same hash and returns `{ id }`. The two success responses carry `cache-control: no-store`; error responses come from `jsonError()`, which sets no cache header.
- `GET /api/config?u=&k=`: 501 without a Blob token, 400/404/403 as above, else `{ config }`. This is what an edit link loads. The wallpaper never calls it.
- `POST /api/bg` (`src/app/api/bg/route.ts`): multipart `file`, `id`, `editKey`. Rejects by `content-length` over 4 MB + 4 KB before reading (413), by `file.size` over 4 MB (413), by JPEG magic bytes (400; `file.type` is ignored). Requires an existing config doc (404 "Save to cloud first") and a matching key (403). Returns `{ url }` with no cache header.

## The editor (`src/app/settings/Editor.tsx`, `LinksPanel.tsx`)

State: `config` (the `WallpaperConfig`), `cloud: CloudRef | null` (`{ id, editKey }`), `uploadKey: string`, `snap`, plus UI state. After the first mount effect sets `ready`, four effects mirror `config`, `snap`, `cloud` and `uploadKey` into their localStorage keys on every change. The upload key is stored in plaintext in the browser; that is the trade-off for friends not having to retype it.

Mount sequence: read localStorage; then look at the URL. `?u=&k=` (both valid) fetches `GET /api/config` and loads the result with the cloud ref; `?c=` decodes locally. Import gate: if localStorage already had a config, the incoming one is parked in `pending` and a bar offers Load / Dismiss, so a visitor's own layout is never silently replaced. If localStorage was empty it is applied directly. Broken links set `importNote` instead of throwing.

Cloud writes are explicit. `saveConfig(next, ref)` posts to `/api/config` with the `x-upload-key` header, creating on a null ref and overwriting otherwise, and stores the returned ref on create. The only automatic save is inside `onUpload`: a photo needs a cloud id, so upload saves first if there is no ref, posts the browser-compressed JPEG (`compress-image.ts`, longest side 2560, quality 0.85) to `/api/bg`, sets `bg` to the returned URL (validated with `isBlobUrl`) and resets scale/pan, then saves again so the config on Blob points at the photo. The preview `<img>` gets `?v=<timestamp>` after an upload because the Blob URL never changes.

The phone canvas is rendered at full pixel size and CSS-scaled to 680 px tall. Pointer capture on the pressed element plus a single `onPointerMove`/`onPointerUp` on the canvas handle widget drag, group drag, glass drag and corner resize, and background pan. The canvas root uses `fontFamily: "WallpaperSans, sans-serif"` and `fontSynthesis: "none"` so the preview cannot show synthetic bold or italic the PNG will not produce.

`LinksPanel` shows the cloud wallpaper link and edit link when `cloud` is set, always shows the stateless link, and holds the iOS Shortcut steps in a `<details>`.

## Hygiene

`next.config.ts` adds `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` and `Content-Security-Policy: frame-ancestors 'none'` to every route and disables the `X-Powered-By` header. `robots.ts` disallows everything, `layout.tsx` sets `robots: { index: false, follow: false }`, and the PNG carries `x-robots-tag: noindex, noimageindex`. `error.tsx` offers "Reset saved layout", which removes the config and cloud keys from localStorage and reloads.

## Tests

`npm test` runs `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test "src/lib/*.test.ts"` with `node:test` and `node:assert/strict`. No framework, no bundler, no dependency. That is why `config.ts` imports `./time.ts` with an extension, and `resolve-bg.ts` and `cloud-server.ts` import `./config.ts` the same way: Node's type stripping loads these files directly and needs explicit extensions, and `tsconfig.json` has `allowImportingTsExtensions: true` so the Next build accepts them. The `--disable-warning` flag silences the ESM-reparse notice that would otherwise require `"type": "module"` in `package.json`. Only `time.ts` and `config.ts` are tested; they are the pure-logic contract everything else builds on (the tz boundary at GMT+7, leap years, the zero-preserving `num`, the `isBgPath` allowlist, encode/decode round-trips).

## What makes this free and what would break it

Free because: the PNG is one Edge invocation per CDN miss, about one per friend per day; Blob holds two small objects per friend at fixed names; writes need a shared secret and happen only on explicit button presses; the editor is static client code and localStorage. There is no service that bills per user.

If the Blob allowance is exhausted, Hobby does not bill (there is no payment method); Vercel blocks Blob access and it comes back after 30 days. In that state `get()` in `/api/life?u=` throws on any non-404 error status (the catch returns an uncached plain-text 500) or returns null on a 404 (a 404 cached for 60 s), so cloud wallpapers stop either way; `resolveBackground` returns `""`, so photo backgrounds in `?c=` links render as the solid theme colour with no error; `put()` throws, so every save and upload is a 500. Stateless and legacy links on demo gradients never touch Blob and keep working.

It would stop being free, or stop being safe, if: a database or KV store were added (paid tiers or a second service to keep alive); an auth provider were added; backgrounds could be pasted as arbitrary URLs (the Edge function becomes an open proxy and the transfer allowance becomes someone else's); `stale-while-revalidate` were added to the cache headers (daily clients would see yesterday); the cache TTL were shortened (every fetch becomes a Blob read); uploads were unauthenticated (anyone could fill 1 GB); or objects got random suffixes (orphans accumulate and need cleanup that in turn needs a cron).
