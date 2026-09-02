# Plan: Wallpaper Settings Page

Upgrade Life Calendar from one hardcoded stacked PNG into a **settings page**: your photo is the canvas, and **each calendar type is a separate piece you drag anywhere** on that photo. The daily iOS Shortcut URL still works. Hosting stays on **Vercel Hobby ($0)**.

This is a plan only. No code until you say to implement.

---

## Goal

A `/settings` page that lets you:

1. Set a **background image** (your photo). That photo is the canvas.
2. Turn on any mix of **calendar types** (and quote). Each type is its **own piece**.
3. **Drag each piece independently** anywhere on the photo — not a stacked column. Life grid top-left, year grid bottom, quote in the middle, week counter wherever: all valid.
4. Copy a **stable wallpaper URL** the Shortcut fetches every morning.

The generated PNG still updates daily (days left, quote). The background and each piece’s position stay as you saved them.

---

## Constraint: stay free

Vercel Hobby is enough if we do **not** add a real database, auth, or Google APIs.

| Keep | Avoid |
| --- | --- |
| Edge `/api/life` PNG | Postgres / Firebase / Drive as a DB |
| Layout encoded in the wallpaper URL | User accounts |
| One background file (personal use) | Storing every visitor’s photos |

Hobby includes about **1 GB Vercel Blob**, **1M edge requests**, **100 GB transfer**. Fine for you (and a few friends). A public upload site would fill Blob and hit write limits.

---

## Storage: Google Drive vs better

**Do not use Google Drive as the image database.** Drive share links are preview pages, not image URLs. Direct-link hacks (`uc?export=view`, thumbnails) break, return 403/429, and throttle. `@vercel/og` needs a **raw image** it can `fetch`. Drive is the opposite of that.

### Recommended (free, personal)

**Vercel Blob** for the background you upload in Settings.

- File picker on `/settings` → upload → public Blob URL.
- Wallpaper route loads that URL as `<img>`.
- One wallpaper-sized JPEG/WebP is a few MB. 1 GB is plenty for *your* photos.

### Also support (no storage)

**Paste any public image URL** (Imgur, Cloudflare Images, your own host). Same compositor. Useful if Blob is ever full.

### Optional fallback (fragile)

Paste a Drive share link and try to rewrite it to a thumbnail URL. Preview must succeed before we save. Treat this as “might break next month,” not as the database.

**Default to ship:** Blob upload + paste-URL. Drive only if you still want it after that.

---

## Product: Settings page

Replace the stub homepage with a **phone-framed editor**. The photo is the stage. Calendar types are stickers you place on it.

```
┌─────────────────────────────┐     ┌──────────────────┐
│  Settings                   │     │  Your photo      │
│                             │     │  ┌────────────┐  │
│  Birthday  [1990-01-15]     │     │  │ clock zone │  │
│  Screen    iPhone 14 Pro …  │     │  │            │  │
│                             │     │  │ [life grid]│  │  ← drag this alone
│  Background                 │     │  │            │  │
│  [ Upload ] or [ Paste URL ]│     │  │    [quote] │  │  ← drag this alone
│                             │     │  │            │  │
│  Add to wallpaper           │     │  │ [year grid]│  │  ← drag this alone
│  ☑ Days left in life        │     │  └────────────┘  │
│  ☑ Life grid                │     │  Copy wallpaper URL
│  ☑ Days left this year      │     └──────────────────┘
│  ☑ Year grid                │
│  ☑ Days left this week      │
│  ☑ Quote of the day         │
└─────────────────────────────┘
```

### Free placement (this is the product)

- Checking a type **adds one draggable overlay** on the photo. Unchecking removes it.
- Each overlay moves **by itself**. There is no shared column, no locked “life then quote then year” stack (that is only today’s hardcoded PNG).
- Position is `x%, y%` of the wallpaper (top-left of that widget). Same % on a 1170×2532 PNG and on the phone preview.
- Overlap is allowed (quote over a grid). Last dragged piece sits on top (`z`).
- No snap-to-grid in v1 — drop it where you let go. Optional nudge later.
- A faint **clock zone** at the top is a warning, not a wall. You can still drop there if you want.

### Editor vs PNG

The editor is a **live canvas**, not a screenshot you drag on:

- Background = your image (`object-fit: cover`).
- Each enabled type = its own absolutely positioned node (pointer-drag / touch-drag).
- “Copy URL” then `/api/life` draws those **same** widgets at those **same** % on the PNG.

A second “exact PNG preview” (img of the API) is a check after you stop dragging, not the thing you grab. Dragging on a rasterized image feels wrong.

---

## Calendar types (v1)

Each row is a **separate sticker**. Turning three of them on means three independent positions on the photo.

| ID | What it shows |
| --- | --- |
| `daysLife` | “You have N days left” + optional battery |
| `gridLife` | 80-year split-circle grid (current) |
| `daysYear` | Days left this year |
| `gridYear` | 365/366 day dots (current) |
| `daysWeek` | Days left this week (Mon–Sun, GMT+7) |
| `quote` | Quote of the day (not the static Rest/Reset line) |

**Quote of the day:** a local list in the repo (50–100 quotes). Pick by date (`dayOfYear % quotes.length`). No API, no cost, changes at midnight GMT+7 with the rest of the wallpaper.

v1 does **not** include a week-dot grid, month grid, or custom quote text. Easy to add later.

---

## Architecture after the upgrade

Stay **stateless**. No DB for layout. The wallpaper URL *is* the save file.

```
Browser /settings
  → optional POST /api/bg  (Blob upload)
  → live preview GET /api/life?c=<compact-config>
  → user copies that URL into iOS Shortcut

Shortcut (daily)
  → GET /api/life?c=...
  → Edge: fetch BG, date math, place widgets, PNG
```

### Config in the URL

One query param `c` (base64url JSON, or a short token list). Example fields:

```json
{
  "birthday": "1990-01-15",
  "life": 80,
  "width": 1179,
  "height": 2556,
  "bg": "https://....public.blob.vercel-storage.com/bg.webp",
  "widgets": [
    { "id": "gridLife", "x": 6, "y": 18, "z": 1 },
    { "id": "quote", "x": 12, "y": 48, "z": 3 },
    { "id": "gridYear", "x": 8, "y": 72, "z": 2 }
  ]
}
```

- Small enough for a GET URL (no background bytes in the query).
- Bookmarkable. If you lose the Settings tab, the Shortcut URL still has everything.
- Editor also keeps a copy in `localStorage` so the page reopens as you left it.

Keep today’s params (`birthday`, `width`, `height`, `life`) as a **legacy** path so old Shortcut URLs keep working.

### Split the god file

Today everything is `src/app/api/life/route.tsx`. Split into:

- `src/lib/time.ts` — GMT+7 age / days left / week
- `src/lib/quotes.ts` — date → quote
- `src/lib/widgets/*.tsx` — SVG/JSX for each preset (Satori-safe inline styles)
- `src/lib/config.ts` — parse/serialize `c`
- `src/app/api/life/route.tsx` — full-bleed BG, then each widget at its own `left`/`top` % (absolute). No single bounding box.
- `src/app/api/bg/route.ts` — Blob upload (only if we ship upload)
- `src/app/settings/page.tsx` — editor UI

`@vercel/og` (Satori) still cannot use Tailwind in the PNG. Widgets stay inline-style + SVG. The Settings **page** can use Tailwind.

---

## Background image rules

- Accept JPEG / PNG / WebP. Max ~4 MB. Resize/compress on upload (longest side ~1600px) so Edge fetch stays fast.
- Draw as full-bleed `object-fit: cover`. Dark scrim optional later if text is unreadable; skip for v1 unless preview looks bad.
- If `bg` is missing, keep the current `#111111` fill (old URLs still look right).
- If the BG URL fails to load, still render widgets on the dark fill rather than 500.

---

## Implementation phases

Do these in order. Each phase is a working demo.

### Phase 0 — Foundations

- Extract date math from the route into `src/lib/time.ts`.
- Keep output pixel-identical for the current hardcoded layout (regression: same birthday → same numbers).

**Verify:** existing `/api/life?birthday=...` still returns a PNG.

### Phase 1 — Settings canvas (drag is in from day one)

- Build `/settings`: phone frame, birthday, screen size, background (solid `#111` until Phase 3).
- Each enabled calendar type is a **separate DOM layer** on that frame.
- Pointer/touch drag updates that type’s `x, y` only. Other types do not move.
- Default: today’s four blocks **as four pieces**, pre-placed where they are now (so the first load looks familiar) — they are already independently movable.

**Verify:** drag only the year grid to the bottom; life grid stays put.

### Phase 2 — Toggles, URL, quote, week

- Toggle adds/removes that one sticker (new ones spawn in the center).
- Encode `c` (each widget: `id`, `x`, `y`, `z`).
- Quote of the day from local list. Add days-left-this-week as another sticker.
- After drag-end, optionally refresh an API PNG thumbnail so you can confirm the Shortcut image.

**Verify:** life grid top-left, year grid bottom-right, quote center. Copied URL PNG matches those three positions. Uncheck life grid → only two pieces remain, still where you left them.

### Phase 3 — Custom background

- Paste public image URL → compositor uses it.
- Upload via Vercel Blob (`POST /api/bg`) → save Blob URL into `c`.
- Drive paste only if you still want it (rewrite + “preview must work”).

**Verify:** upload a photo, drag the year calendar onto a clear part of the photo and the quote onto another; next day the photo and those two spots are unchanged, numbers/quote text update.

### Phase 4 — Polish (only if Phase 3 is solid)

- Screen presets (iPhone 13/14/15/16 logical wallpaper sizes).
- “Copy Shortcut URL” + short iOS setup note on the page.
- Optional: timezone dropdown (default GMT+7). Not required for v1.

---

## What we will not build (v1)

- Google Drive OAuth / folder sync / “Drive as database”
- Accounts, passwords, or a widget marketplace
- A locked “all calendars in one column” layout (today’s PNG). After this, that stack is only the default starting positions.
- Arbitrary HTML/CSS on the wallpaper (Satori is not a browser)
- Server-side quote APIs
- Multi-user public hosting of everyone’s photos (Hobby Blob would die)

---

## Risks

| Risk | Mitigation |
| --- | --- |
| Editor sticker ≠ PNG widget size | Same box model (fixed widget width, x/y as %); PNG check after drag-end |
| Long `c` URLs | Keep JSON tiny (ids + two numbers). No image data in `c` |
| Blob fetch from Edge | Public Blob URLs; compress on upload |
| Drive 403/429 | Not the default path |
| Hobby pause if you share the upload page widely | Personal use; no public “free image host” |

---

## Success criteria

The upgrade is done when you can:

1. Open `/settings` on Vercel.
2. Upload (or paste) a background.
3. Turn on several types at once (life, year, week, quote).
4. Drag **each one separately** to a different place on the photo (not a vertical stack).
5. Paste the copied URL into the existing iOS Shortcut.
6. Next morning the photo and positions are the same; the numbers and quote have updated.

Still $0. No Google Drive required.

---

## Assumption (say if wrong)

This is **your** wallpaper tool, not a product for thousands of uploaders. That is why Blob + URL-as-config stays free.

If you want Drive-paste anyway, say so and it becomes an extra toggle in Phase 3 — not the storage layer.
