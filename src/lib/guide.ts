// The guide an AI reads before writing an instruction. Built from the catalog and the constants, so it cannot
// drift from what the site actually accepts.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).
import {
  DEFAULT_CONFIG,
  ISLAND_ITEM_IDS,
  MAX_AUTHOR_CHARS,
  MAX_COUNTDOWN_LABEL,
  MAX_GOALS,
  MAX_QUOTE_CHARS,
  MAX_QUOTE_LINES,
  MAX_QUOTES,
  MAX_TEXT_CHARS,
  SAFE_AREAS,
  SCREEN_PRESETS,
  WIDGET_CATALOG,
  freeBand,
  type WallpaperConfig,
} from "./config.ts";
import { toInstruction } from "./instruction.ts";
import { TEMPLATE_IDS, TEMPLATE_LABELS, templateLayout } from "./templates.ts";
import { THEME_LIST } from "./themes.ts";

const json = (value: unknown) => "```json\n" + JSON.stringify(value, null, 2) + "\n```";

function band(row: "none" | "top" | "bottom"): string {
  const b = freeBand(row);
  return `${b.top}% to ${b.bottom}%`;
}

/** The guide as Markdown. */
export function buildGuide(): string {
  const example = (id: (typeof TEMPLATE_IDS)[number], row: "none" | "top" | "bottom", patch: Partial<WallpaperConfig> = {}) => {
    const layout = templateLayout(id, row);
    return toInstruction({ ...DEFAULT_CONFIG, lock: { widgets: row }, ...layout, ...patch });
  };

  return `# Life Calendar wallpaper: guide for AI assistants

You are helping someone design an iPhone lock-screen wallpaper for the Life Calendar site. The wallpaper is a
picture: a backdrop (a theme or the user's photo) with "pieces" on it that count days. Nothing on it can be tapped.

Your job: answer with ONE JSON object (the "instruction"). The user pastes it into **Share → Import layout** on the
site. Put it in a \`\`\`json code block. Keep any explanation outside the block.

Ask the user for their wallpaper image if they have one, and look at it before placing pieces: keep pieces off
the main subject and off busy areas, and choose colours that read on the photo.

## The screen and its careful areas

Positions are percentages of the screen: \`x\` across (0 = left edge, 100 = right edge), \`y\` down (0 = top).
\`y\` is always the TOP edge of a piece. \`x\` is the piece's left edge, centre or right edge, depending on \`align\`.

iOS draws its own things over the wallpaper. Never put a piece there:

| Area | From top | Notes |
|---|---|---|
| Date | ${SAFE_AREAS.date.top}% to ${SAFE_AREAS.date.bottom}% | always |
| Clock | ${SAFE_AREAS.clock.top}% to ${SAFE_AREAS.clock.bottom}% | always |
| Widget row, under the clock | ${SAFE_AREAS.widgetsTop.top}% to ${SAFE_AREAS.widgetsTop.bottom}% | only if the user has widgets there |
| Widget row, at the bottom | ${SAFE_AREAS.widgetsBottom.top}% to ${SAFE_AREAS.widgetsBottom.bottom}% | only if the user has widgets there (estimate) |
| Flashlight and camera | ${SAFE_AREAS.buttons.top}% to ${SAFE_AREAS.buttons.bottom}% | two circles, x ${SAFE_AREAS.buttons.left.join("–")}% and ${SAFE_AREAS.buttons.right.join("–")}% |

So the free band for pieces is:

- no widgets: y ${band("none")}
- widgets under the clock (\`"under-clock"\`): y ${band("top")}
- widgets at the bottom (\`"bottom"\`): y ${band("bottom")}

Ask the user where their lock-screen widgets are, and set \`lockScreen.widgets\` to \`"none"\`, \`"under-clock"\` or \`"bottom"\`.
The site moves a piece that lands in a careful area, and tells the user.

## Pieces

Each piece can appear once in \`pieces\`. Heights are rough, at size 100, in % of the screen height.

| piece | what it shows | designs | height |
|---|---|---|---|
${WIDGET_CATALOG.map((item) => `| \`${item.id}\` | ${item.about} | ${item.variants.map((v) => `\`${v.id}\``).join(", ")} | ${PIECE_HEIGHT_NOTE[item.id]} |`).join("\n")}

Fields of a piece:

- \`piece\` (required) and \`design\` (optional; the first design is the default)
- \`x\`, \`y\`: position in %, see above. Default \`x\` 50, \`align\` "center".
- \`align\`: "left", "center" or "right". It sets what \`x\` means and how the text lines up.
- \`size\`: 40 to 250, 100 is normal.
- \`color\`: "#rrggbb", or null for the theme's text colour. On a photo pick a colour that contrasts.
- \`opacity\`: 10 to 100.

Widths at size 100, to keep pieces on screen: number pieces about 45% wide, grids and bars about 66–90%,
quotes about 76% (set by \`quoteStyle.width\`), goal cards and lines about 64%, goal rings about 30%.

## The island bar

A black (or glass, or light) bar joined to a screen edge, showing rings and meters. It has its own list, so the
same number can be in the bar and also a free piece.

- \`items\`: any of ${ISLAND_ITEM_IDS.map((id) => `\`${id}\``).join(", ")}. The "days" ones and the goals (\`countdown\` is goal 1) are rings, the grids are segmented meters.
- \`edge\`: "right", "left", "top" (a pill under the clock) or "bottom".
- \`position\`: 0–100, the centre of the bar along its edge.
- \`label\`: "auto" (percent for life, days for the rest), "percent", "days" or "icon" (no label). \`style\`: "black", "glass" or "light". \`noise\`: 0–100 (glass only).
- \`quote\`: true shows the quote as a pill (under the clock, or above a bottom bar).

A side bar is about 15.5% of the width and each ring takes about 9% of the height. Leave it out or set
\`"on": false\` for no bar.

## Rings

One \`rings\` section controls every ring: the island bar, the \`ring\` design of \`daysLife\`, and goal rings and bars.

- \`show\`: "left" (the arc is the time left and shrinks) or "used" (the arc is the time used and grows). The label says the same thing.
- \`color\`: "auto" colours each ring by the time left (green over 50%, yellow 25–50%, orange 10–25%, red under 10%),
  "accent" uses the theme accent, "custom" uses \`colors\`.
- \`colors\`: \`{ "life": "#rrggbb", "year": …, "week": …, "goal": … }\`, used when \`color\` is "custom".
- \`icon\`: "glyph" draws a small picture inside each island ring, "number" draws the number there and names the ring underneath.

## Themes

\`theme.name\` is one of: ${THEME_LIST.map((t) => `\`${t.id}\` (${t.label}${t.light ? ", light backdrop with dark text" : ""})`).join(", ")}.

- \`photo\` uses the image the user uploads on the site. You cannot attach an image through the instruction.
- \`accent\`: "#rrggbb" for rings' highlights, bars and the current day, or null for the theme's own accent.
- \`photoDim\`: 0–70, a dark wash over the photo so text reads. \`shadow\`: true puts a soft shadow behind text.

## Quotes, goals and text

- \`quotes.source\`: "builtin" (Stoic quotes), "mine", or "mix". \`quotes.show\`: "daily", "shuffle" or "pin" (with \`pin\`: index).
- \`quotes.list\`: up to ${MAX_QUOTES} of \`{ "text": "…", "author": "…" }\`; text up to ${MAX_QUOTE_CHARS} characters, author up to ${MAX_AUTHOR_CHARS} (may be "").
- A quote keeps its line breaks: write \`\\n\` in \`text\` to start a new line (up to ${MAX_QUOTE_LINES} lines).
- In a quote, words between stars (\`Do the *hard thing* first.\`) are drawn in the accent colour.
- \`quoteStyle\`: \`weight\` "regular" or "bold"; \`upper\` true for capitals; \`width\` 160–360 (line width, 300 is normal);
  \`line\` 1–2 (line spacing, 1.4 is normal); \`spacing\` -1 to 8 (letter spacing); \`author\` and \`mark\` (the big opening quote mark)
  each "auto", "on" or "off"; \`emphasis\` false turns the starred-word colour off. Alignment comes from the quote piece's \`align\`.
- \`goals\`: up to ${MAX_GOALS} of \`{ "name": "…", "start": "YYYY-MM-DD" or null, "end": "YYYY-MM-DD", "unit": "days" or "weeks", "color": "#rrggbb" or null }\`,
  name up to ${MAX_COUNTDOWN_LABEL} characters. Goal 1 shows in the \`countdown\` piece, goal 2 in \`goal2\`, goal 3 in \`goal3\`.
  With a start date the piece shows progress ("day 41 of 90") and hides a week after the end; without one it is a plain countdown.
- \`text\`: up to ${MAX_TEXT_CHARS} characters. Needs the \`text\` piece to show.

## Screens

\`screen\` is one of: ${SCREEN_PRESETS.map((s) => `"${s.name}"`).join(", ")}. Leave it out to keep the user's current screen.

## What you cannot set

The birthday, life expectancy, timezone and the photo itself stay as the user has them on the site.
Leave a whole section out (for example \`quotes\`) to keep what the user already has.

## Examples

${TEMPLATE_LABELS.dashboard}, no widgets:

${json(example("dashboard", "none"))}

${TEMPLATE_LABELS.island}, widgets under the clock, on the user's photo, with their own quote:

${json(example("island", "top", { theme: "photo", accent: "#ff4b36", text: "Make it count.", quotes: { source: "mine", show: "daily", pin: 0, list: [{ text: "Rest. Reset. Restart. Refocus.", author: "" }] } }))}
`;
}

const PIECE_HEIGHT_NOTE: Record<string, string> = {
  daysLife: "9.5% (ring 16%, bar 3.6%)",
  gridLife: "11.5% (decades 8.7%)",
  daysYear: "9.5% (bar 3.6%)",
  gridYear: "5.5%",
  daysWeek: "6% (dots 2.6%, count 9.5%)",
  today: "8% (compact 3%)",
  countdown: "18% (ring 19%, line 3%)",
  goal2: "18% (ring 19%, line 3%)",
  goal3: "18% (ring 19%, line 3%)",
  text: "5% per line",
  quote: "8% and up, grows with the text",
};

/** The guide plus the user's current layout, ready to paste into a chat. */
export function buildPrompt(config: WallpaperConfig): string {
  return `${buildGuide()}
## My current layout

This is what I have now. Change what I ask for and keep the rest.

${json(toInstruction(config))}

Now ask me what I would like, or look at the wallpaper image I attach, then reply with the new instruction.
`;
}
