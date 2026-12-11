# Life Calendar

A daily lock-screen wallpaper. The server renders a PNG that shows how many days you have left (in life, in the year, in the week), a life grid, a year grid and a quote, on top of a demo gradient or your own photo. An iOS Shortcut fetches the PNG every morning and sets it as the lock screen. You design the layout once in `/settings` and paste one URL into the Shortcut; the numbers and quote change every day, the layout does not.

It runs on Vercel Hobby at $0. There is no database, no login and no paid service. Vercel Blob, inside the Hobby allowance, is the only storage, and it is optional.

## Use the hosted editor

If someone is hosting this for you, this is the whole flow.

1. Open `/settings` on the hosted site (the root `/` redirects there).
2. **Birthday** – pick your date of birth. You get no wallpaper link and cannot save until this is set.
3. **Life expectancy (years)** – default 80, allowed 1 to 120.
4. **Timezone** – pick your zone from the list, or tap **Use my zone**. This is when the wallpaper rolls over to the next day.
5. **Screen** – pick your iPhone model. The PNG is rendered at that exact pixel size.
6. **Layers** – tap **BG**, **Filter** or **Text** to edit each layer. Front to back the order is Text, Filter, BG.
   - **BG**: tap one of the four demo gradients (Night, Ember, Forest, Slate), or tap **Upload photo**. Upload needs the upload key (see step 8) and saves your layout to the cloud first if you have not yet. The photo is resized in your browser (longest side 2560 px) and stored as a JPEG under 4 MB. Drag on the phone to pan; use **Size** to zoom.
   - **Filter**: the glass rectangle. Drag it, pull the orange corners to resize, adjust **Corner curve**, **Opacity** and **Noise**, or untick **Show glass**.
   - **Text**: tick the pieces you want (Days left in life, Life grid, Days left this year, Year grid, Days left this week, Quote of the day) and pick a design for each. Drag pieces on the phone. Shift-click to select several, then use **Align** (Left, Center, Right, Top, Middle, Bottom). **Snap to grid** snaps to a 5% grid centred on the phone.
7. Your layout is saved in this browser automatically. You do not need the cloud to use the editor.
8. **Cloud** – paste the **Upload key** the host gave you, then tap **Save to cloud**. The first save creates a cloud layout and shows "Saved to cloud. Keep the edit link somewhere safe."
9. **Links** – tap **Copy** next to **Wallpaper link**. If you skipped the cloud, copy the **Stateless link** instead.
10. Set up the iOS Shortcut. These are the steps as the editor shows them (under "Set up the iOS Shortcut"):

    1. "Open the Shortcuts app and tap Automation at the bottom, then tap + (New Automation)."
    2. "Choose Time of Day. Set a time such as 6:00, pick Daily, choose Run Immediately, then tap Next."
    3. "Tap New Blank Automation. Add the action \"Get Contents of URL\" and paste the wallpaper link into its URL field."
    4. "Add the action \"Set Wallpaper\". Choose Lock Screen and turn off \"Show Preview\"."
    5. "Tap Done."

    "Verified on iOS 17/18. Apple renames these actions between versions."

You can also tap **Open PNG in a new tab** to see today's image. That link is always the stateless link, even after a cloud save, so it does not exercise the `?u=` wallpaper link; to test that one, paste it into the browser yourself.

### Wallpaper link vs Edit link

After a cloud save the Links panel shows two links.

- **Wallpaper link** (`/api/life?u=<id>`) only renders the PNG. It cannot change anything. This is the one that goes in the Shortcut. Edit your layout in `/settings` any time and tap **Save to cloud**; the phone picks up the new layout the next morning.
- **Edit link (private)** (`/settings?u=<id>&k=<editKey>`) opens the editor with your cloud layout loaded and lets you overwrite it. Anyone who has it can change your wallpaper. Keep it; it is the only way to edit the layout from another device. The host cannot recover it for you.

If you open an edit link or a stateless link on a device that already has a layout, the editor asks "This link has a layout. Load it? (replaces your saved one)" before touching anything.

**Privacy:** the links contain your birthday. The stateless link carries it literally in the `c=` parameter. For a cloud layout, the saved config `configs/<id>.json` is a public blob whose path is the wallpaper id, so anyone with the wallpaper link who also knows the store hostname (it is visible in every Blob photo URL, for example inside a stateless link that uses a photo) can fetch the whole config, birthday included, plus the sha256 hash of the edit key (not the key itself). The photo sits at `bg/<id>.jpg` on the same host and is derivable the same way. Share the wallpaper link only with people you trust.

## Three kinds of wallpaper URL

| URL | Needs | What it is for |
| --- | --- | --- |
| `/api/life?birthday=YYYY-MM-DD` (optional `width`, `height`, `life`, `tz` in minutes east of UTC) | Nothing | The original fixed stacked layout: days-left line, life grid, "Rest / Reset / Restart / Refocus", year grid. Kept so old Shortcuts keep working. |
| `/api/life?c=<base64url config>` | Nothing | The whole layout travels in the URL. Works without Blob and without the upload key. Any change means copying a new link into the Shortcut. |
| `/api/life?u=<id>` | Blob store on the host, a cloud save by you | Stable URL. Paste it once; edit later in `/settings`. |

All three return `image/png` and are cached by Vercel's CDN until the next local midnight in the configured timezone. The saved-wallpaper link (`u=`) is the exception: its URL stays the same while the layout changes, so it is cached for 5 minutes at most and a change saved in the editor reaches the Shortcut within minutes.

## Deploy your own (free)

1. Fork the repository and import it into Vercel as a Next.js project. The Hobby plan is enough.
2. Environment variables. All are optional; the app runs with none. See `.env.example`.
   - `SITE_PASSWORD` – locks the site. `/settings` and the cloud APIs need a login (one shared password, remembered for a year by a cookie), and every `/api/life` URL must carry `&key=<access key>`. The editor puts the key into the links it shows and lists it as **Access key**; for an old `?birthday=` Shortcut URL, append `&key=` plus that key. Changing the password logs everyone out and changes the key, so every Shortcut URL needs updating. Without it the site is open, as before. There is no rate limit on login attempts (only a 1 s delay per wrong try), so use a long password.
   - `BLOB_READ_WRITE_TOKEN` – Vercel Blob token. Without it, photo upload, Save to cloud, opening an edit link and `?u=` wallpapers return 501. Stateless and legacy URLs still work with the demo gradients.
   - `UPLOAD_KEY` – a shared secret you make up. Every write (`POST /api/config`, `POST /api/bg`) must send it as the `x-upload-key` header. Without it every cloud save and upload returns 501, even with a Blob token.
3. Optional: in the Vercel project, Storage, create a Blob store and connect it. Vercel adds `BLOB_READ_WRITE_TOKEN` for you.
4. Set `UPLOAD_KEY` to a long random string and give it to the friends you host. They paste it into the Cloud section once; the browser remembers it.

### What it costs

Vercel Hobby includes, per month: 1 GB Blob storage, 10,000 simple operations, 2,000 advanced operations and 10 GB of Blob data transfer. Vercel's pricing page does not print these Hobby figures (it only says Hobby is free within the usage limits), so verify them in your dashboard; it does say the included usage is shared across all Vercel services in your project. In Vercel's terms, a simple operation is a blob fetched by its URL on a CDN cache miss (or a `head()`); an advanced operation is `put()`, `copy()` or `list()`; `del()` is free and CDN cache hits do not count. So every read this app makes is simple and every save or upload is advanced. Browsing the store in the Vercel dashboard also counts as advanced operations. Hobby additionally rate-limits Blob at 1,200 simple and 900 advanced operations per minute (per the pricing page; verify in your dashboard), which nothing here comes close to. Everything else (Edge function for the PNG, the Node functions for saving, the static editor) fits comfortably in the Hobby compute and bandwidth allowance.

One friend costs about this:

- Storage: one `configs/<id>.json` under 1 KB (a full document with six widgets, a photo URL and the key hash measures about 730 bytes) plus one `bg/<id>-<stamp>.jpg`, at most 4 MB and, as a rough estimate, usually well under that after the browser resize to 2560 px at JPEG quality 0.85. Every upload gets a new file name (so the cached wallpaper cannot keep showing the old photo) and the earlier photos of that layout are deleted; nothing accumulates.
- Reads: the PNG is cached by Vercel's CDN (5 minutes for the saved-wallpaper link), so a daily Shortcut fetch is roughly one config read plus one photo read per day, about 60 simple operations and a few tens of MB of transfer per month for a typical photo (up to about 120 MB at the 4 MB cap). Two things make each of those a counted read: `get()` in `@vercel/blob` 2.8 reads through the Blob CDN (`useCache` defaults to true), and both objects are written with `cacheControlMaxAge: 60`, so a once-a-day access is always a Blob cache miss, one simple operation each. "One PNG render per day" is itself an estimate: the PNG cache is regional and entries can be evicted, and every extra miss is another config read plus photo read.
- Writes: one per Save to cloud and one per photo upload (an upload also saves the config, so two or three writes). Saves are explicit, never automatic.

Where the ceiling is: storage runs out first, at around 250 friends each with a 4 MB photo (far more with typical photo sizes). Reads would not be a problem before that. Writes are capped by the 2,000 advanced-operation allowance, so a few hundred saves and uploads a month across everyone, minus whatever the owner spends browsing the store in the dashboard. Hobby has no payment method attached, so an exhausted allowance cannot turn into a bill. Instead, per Vercel's pricing page, you lose access to Blob and have to wait until 30 days have passed before it works again. While that lasts: `?u=` wallpapers fail, because the config read either throws (an uncached plain-text 500) or comes back missing (a 404), so the Shortcut gets no image; photo backgrounds in `?c=` links silently render as the solid theme colour, because `resolveBackground` returns an empty string; Save to cloud and Upload photo fail with 500. Stateless and legacy links with demo gradients keep working, since they never touch Blob.

## Local development

Node 22.18 or newer (24 also works). `npm test` relies on Node's built-in TypeScript type stripping, which is on by default from 22.18; earlier 22.x releases need `--experimental-strip-types`, and the `test` script does not pass it. Checked with Node 22.20.0.

```
npm install
npm run dev      # http://localhost:3000 redirects to /settings
npm test         # node --test over src/lib/*.test.ts, no test framework
npm run lint     # eslint
npm run build    # next build
```

Copy `.env.example` to `.env.local` and fill in the two variables if you want cloud save and upload locally. Without them the editor works with the demo gradients and the stateless link.

## Known limits

- The PNG renders with one font: Geist Regular 400, the font bundled with `@vercel/og`. Weights and italics in the widget code are ignored in the export, so "bold" and "italic" designs look the same as regular. The editor preview uses the same font with `font-synthesis: none` so it does not fake what the PNG cannot draw.
- Glass blur in the PNG only applies over photo backgrounds. Over a demo gradient the glass is a tint, border and noise without blur (blurring a gradient changes nothing visible and produces seams in the renderer).
- The timezone is a fixed offset in minutes, not a named zone. There is no daylight-saving handling; if your clock changes, the wallpaper rolls over an hour early or late until you change the setting.
- Backgrounds are either a demo gradient or a file in the host's own Vercel Blob store. There is no paste-a-URL option, on purpose: an Edge function that fetches arbitrary URLs is an open proxy.
- Uploads are converted to JPEG in the browser; the server rejects anything that is not a JPEG by magic bytes. PNG and WebP files are accepted by the file picker and converted.
- The pieces have fixed sizes in pixels. There is no per-piece scale, and pieces are always the same size on every screen preset.
- Quotes come from a fixed list of Stoic quotes, chosen by day of year. No custom quote text.

## Font license

`public/fonts/Geist-Regular.ttf` is Geist by Vercel, licensed under the SIL Open Font License 1.1. The license text is in `public/fonts/LICENSE.txt`. The same file is bundled inside `@vercel/og` for the PNG.
