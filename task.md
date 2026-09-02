# Tasks

Status board. What shipped, what is genuinely open, and what we refuse to do.

## Done

### Wallpaper rendering (`/api/life`)
- Three URL modes: legacy `?birthday=`, stateless `?c=`, cloud `?u=`. Dispatch order u, c, birthday.
- Composed renderer: background (demo gradient, Blob photo or solid), glass with a real blur over photos (second blurred background copy inside a clipped div), inset border, noise tile, widgets sorted by z.
- Legacy renderer kept unchanged in look; life grid sized from `life` instead of a hardcoded 40 cells.
- Life grid honours life expectancy in all three variants. Months variant marks the current month correctly.
- `toLocaleString("en-US")` everywhere so the Edge locale cannot change the output.
- PNG buffered inside try/catch so a satori throw is a 500, not a truncated 200.
- Cache headers: four lowercase keys, `s-maxage` to local midnight, no `stale-while-revalidate`, 60 s CDN cache on u-mode 404/400.
- `resolve-bg`: Blob-host allowlist only, 5 s timeout, no redirects, content-length and streaming 4 MB cap, JPEG/PNG magic bytes only, edge-safe base64.

### Config and time (`src/lib/config.ts`, `src/lib/time.ts`)
- `WallpaperConfig` with `tz` (minutes east of UTC) and `glass.on`.
- `normalizeConfig` never throws; `num` keeps zeros; clamps shared by every entry point.
- `isBgPath` exact allowlist: demo ids or `https://*.public.blob.vercel-storage.com/...`.
- `isBirthday` strict validator; `secondsUntilNextMidnight`; timezone as a parameter everywhere.
- URL builders: `wallpaperUrl`, `cloudWallpaperUrl`, `editUrl`. iPhone 16 Pro Max preset.

### Cloud (`/api/config`, `/api/bg`, `src/lib/cloud-server.ts`)
- Blob-as-storage: `configs/<id>.json` and `bg/<id>.jpg`, fixed names, overwrite in place, `cacheControlMaxAge: 60`.
- Write gate: `UPLOAD_KEY` via `x-upload-key` header plus per-config edit key (sha256 stored, timing-safe compares).
- 501 when not configured, 401 wrong upload key, 403 wrong edit key, 404 missing, 413 too large.
- Body caps (64 KB config, 4 MB photo) checked by content-length and again after reading. JPEG sniffed by magic bytes.

### Editor (`/settings`)
- Layers: BG (demo picker, upload, size, pan), Filter (glass on/off, drag, corner resize, curve, opacity, noise), Text (toggle pieces, variants, drag, shift-click multi-select, align, snap to centred grid).
- Birthday (max today), life expectancy, screen preset, timezone select with "Use my zone".
- Import gate for `?u=&k=` and `?c=`: asks before replacing a saved layout.
- Cloud section: upload key (remembered in the browser), explicit Save to cloud, forget-on-this-device.
- Photo upload: browser-side resize to JPEG, saves to cloud first, cache-busted preview, no local-only preview that the PNG cannot see.
- Links panel: wallpaper link, private edit link, stateless link, copy with fallback, privacy line, iOS Shortcut steps, Open PNG.
- Preview uses Geist Regular with `font-synthesis: none` so it matches the PNG.

### Hygiene
- `robots.ts` disallow all; `metadata.robots` noindex; `x-robots-tag` on the PNG.
- Security headers in `next.config.ts`; `poweredByHeader: false`.
- `error.tsx` with "Reset saved layout".
- `.env.example` documenting both optional vars; `.gitignore` allows it.
- Geist Regular copied to `public/fonts` with its OFL license text.
- Dead demo SVGs deleted; `math.ts` folded into `config.ts`.
- `npm test` with `node --test` on `time.ts` and `config.ts`, zero dependencies.
- README, ARCHITECTURE and this file rewritten to match the code.

## Open

- Bold and italic in the PNG. Needs subsetted Geist Medium/SemiBold/Bold and an italic as TTF passed to `ImageResponse({ fonts })`, plus a check that the Edge bundle stays under Vercel's size limit. Until then the `fontWeight`/`fontStyle` declarations in `widgets.tsx` are inert.
- DST-aware timezone. `tz` is a fixed offset. A named-zone version would use `Intl.DateTimeFormat` on the Edge and change the config shape; keep the numeric field for old links.
- More widget variants (three per widget now), and per-widget scale so pieces can be sized to the screen.
- Z-order UI. `z` exists in the config and is honoured by both editor and PNG, but the editor has no way to change it except toggling a widget off and on.
- Legacy renderer duplication. `legacy-wallpaper.tsx` repeats the battery line, split-circle grid and year grid from `widgets.tsx`. It could be removed by mapping the legacy query onto a fixed composed config, if the pixel output is verified to match closely enough for existing Shortcuts.
- Align to each other / distribute (align is to the canvas only).
- Custom quote text.
- Private config blobs. `configs/<id>.json` is written with `access: "public"`, so anyone holding a wallpaper link plus the store hostname can fetch the config (birthday included) and the edit-key hash. `@vercel/blob` 2.8 supports `access: "private"`; switching the config put/get to private would close this without changing the URL scheme. Untested against a real store, so verify on the deployed project before switching.
- Glass blur over demo gradients in the PNG (currently skipped because resvg seams gradient patterns under a filter; a rasterised gradient might avoid it).
- The photo compressor accepts PNG and WebP input and always emits JPEG; transparency is flattened to black.

## Do not do

These are the free-tier and safety refusals. They are not backlog items.

- No KV, no database, no Redis, no auth provider, no paid API, no new runtime dependency. Blob inside the Hobby allowance is the only storage.
- No paste-a-URL backgrounds. The Edge function would become an open proxy. Backgrounds are demo gradients or files in our own Blob store, full stop.
- No `stale-while-revalidate` on the PNG. A once-a-day fetch would get yesterday's image.
- No capitalised cache header keys. `@vercel/og` lowercases its default and a capitalised key appends instead of replacing.
- No shortening of the CDN TTL below local midnight, and no `no-store`. Every CDN miss is a Blob read and an Edge render.
- No automatic cloud saves on change. Writes are explicit button presses; the advanced-operation allowance is 2,000 a month across everyone, and browsing the store in the Vercel dashboard spends the same allowance.
- No random suffixes on Blob objects. Fixed names plus overwrite is what keeps the store from growing.
- Never ship Blob cleanup or deletion endpoints before they sit behind the same auth gate as writes. Deletion without the edit key is worse than orphans.
- No cron-based garbage collection. There is nothing to collect while names are fixed, and a cron is another moving part on the free tier.
- Do not reintroduce `Number(x) || d`. It destroys legitimate zeros in glass and widget positions.
