# Tasks

What this project is for, what is already built, and what is still open.

## What we want

A **settings page** where you design a daily lock-screen wallpaper:

- Stay on **Vercel Hobby (free)**. No Google Drive as a database.
- Your **photo (or a demo BG)** is the canvas.
- **Calendar types** (life / year / week / quote) are separate pieces you drag anywhere.
- **Align** several selected pieces (left, center, right, top, middle, bottom).
- **Snap to grid** with the grid origin at the **center** of the phone (W/2, H/2).
- **Categories** of calendar types, each with **more design variations**.
- **Resize / pan the background**.
- **Three layers** (front → back): **Text** (calendars) → **Filter** (glass morph) → **BG**.
- **Glass morph**: a rounded rectangle you move under the calendars, with resize, corner curve, opacity, and noise.
- Copy a **stable wallpaper URL** so the iOS Shortcut still refreshes every morning (numbers and quote change; layout stays).

Demo work should use a **local demo folder**, not uploads, while we iterate.

---

## What is done

### Product shell
- `/settings` editor; `/` redirects there.
- Phone-framed preview; iOS clock band as a guide.
- Birthday, life expectancy, screen size presets.
- Layout saved in the wallpaper URL (`?c=...`) and in `localStorage`. No database.
- Old Shortcut URLs (`/api/life?birthday=...`) still render the original stacked PNG.

### Placement
- Each calendar type is its own draggable sticker.
- Shift-click **multi-select**.
- **Align** menu: Left, Center, Right, Top, Middle, Bottom (to the canvas).
- **Snap to grid** toggle; grid lines originate at **center** (50%, 50%).
- Group-drag when several pieces are selected.

### Layers
- **Text** — calendars + align + snap.
- **Filter** — glass rectangle: drag, corner resize, corner curve, opacity, noise. Editor uses real blur.
- **BG** — demo picker, upload, size slider, drag to pan.

### Calendar types and designs
Grouped in the sidebar:

| Category | Type | Designs |
| --- | --- | --- |
| Life | Days left in life | Battery, Big number, Stacked |
| Life | Life grid | Split circles, Dots, Bars |
| Year | Days left this year | Sentence, Big number, Fraction |
| Year | Year grid | Dots, Compact, Months |
| Week | Days left this week | Sentence, Big number, Day pills |
| Quote | Quote of the day | Classic, Card, Italic |

Quote of the day comes from a local list (changes with the date, GMT+7).

### Demo folder
`public/demo/` for iteration without Blob:

- `night.svg`, `ember.svg`, `forest.svg`, `slate.svg`
- `noise.svg` (glass grain in the editor)

BG layer: pick a demo, then Copy wallpaper URL.

### Image pipeline
- `/api/life` Edge PNG: BG → glass overlay → text widgets.
- Demo BGs render as gradients in the PNG (Satori cannot reliably load SVG photos).
- Uploaded / http photos: fetch and composite.
- `/api/bg` Vercel Blob upload (needs `BLOB_READ_WRITE_TOKEN` on Vercel). Without the token, use demo BGs or a public image URL.

### Stack
Next.js 16 App Router, `@vercel/og`, TypeScript. Stateless config. Hobby-friendly.

---

## What is not done yet

### Still wanted (product)
- **More design variations** per calendar type (only three styles each so far).
- **True glass blur on the exported PNG** — the PNG is a frosted overlay; Satori has no `backdrop-filter`. Editor glass looks more “real” than the Shortcut image.
- **Paste public image URL** on the BG layer (upload + demo exist; URL field was dropped in the layer rewrite).
- **Google Drive paste** — not built on purpose; Drive is a bad image host. Use demo / Blob / a real public URL instead.
- **Timezone picker** — still hardcoded GMT+7.
- **Custom quote text** (not only the daily list).
- **Reorder Text pieces** in a layer list (z-order UI).
- **Vercel Blob store** hooked up on the live project so uploads survive for the Shortcut.

### Polish / bugs
- Next.js **hydration warning** on `/settings` (client vs server first paint).
- Glass on PNG has no real blur of the photo behind it.
- Align is to the **canvas**, not “align to each other” / distribute.
- Demo BGs are gradients, not real photos.

---

## Suggested next tasks

1. Put the **paste image URL** field back on the BG layer.
2. Add **more calendar styles** (the ones you care about first).
3. Create a **Blob store** on Vercel so uploads work in production.
4. Decide if PNG glass “good enough” or we switch wallpaper generation to a path that can blur (heavier, maybe not Edge OG).
5. Fix the settings page hydration warning.
6. Optional: timezone, custom quote, z-order list, Drive-paste (only if you still want it).
