// `.ts` extension on purpose: this module and ./time.ts are loaded directly by
// `node --test` (no bundler), which needs explicit extensions.
import { DEFAULT_TZ_MINUTES, MAX_TZ_MINUTES, MIN_TZ_MINUTES, isBirthday, isIsoDate } from "./time.ts";

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Finite number from a number or numeric string, else `fallback`. Unlike `Number(v) || d`, keeps a legitimate 0. */
export function num(v: unknown, fallback: number): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

/** A `#rrggbb` colour, lower-cased, or "" when the value is not one. "" means "use the theme's colour". */
export function hexOrEmpty(value: unknown): string {
  return typeof value === "string" && HEX_RE.test(value) ? value.toLowerCase() : "";
}

/** A single line of user text: control characters and line breaks become spaces, then it is trimmed and cut. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return Array.from(value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim()).slice(0, max).join("");
}

export const MAX_QUOTE_LINES = 6;

/**
 * A quote, which may run over several lines: line breaks are kept (up to `MAX_QUOTE_LINES`, blank lines
 * dropped), every other control character becomes a space, and the whole is cut to `max` characters.
 */
export function cleanQuoteText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const lines = value
    .split(/\r\n|\r|\n/)
    .map((line) => line.replace(/ *[\u0000-\u001f\u007f]+ */g, " ").trim())
    .filter(Boolean);
  const kept = lines.length > MAX_QUOTE_LINES ? [...lines.slice(0, MAX_QUOTE_LINES - 1), lines.slice(MAX_QUOTE_LINES - 1).join(" ")] : lines;
  return Array.from(kept.join("\n")).slice(0, max).join("").trim();
}

export const WIDGET_IDS = [
  "daysLife",
  "gridLife",
  "daysYear",
  "gridYear",
  "daysWeek",
  "today",
  "countdown",
  "goal2",
  "goal3",
  "text",
  "quote",
] as const;

export type WidgetId = (typeof WIDGET_IDS)[number];

export type WidgetVariant = {
  id: string;
  label: string;
};

export type CatalogItem = {
  id: WidgetId;
  label: string;
  /** One line for the AI guide and the piece picker. */
  about: string;
  variants: WidgetVariant[];
};

export type CatalogCategory = {
  id: string;
  label: string;
  items: CatalogItem[];
};

export const PIECE_ALIGNS = ["left", "center", "right"] as const;
export type PieceAlign = (typeof PIECE_ALIGNS)[number];

export type PlacedWidget = {
  id: WidgetId;
  variant: string;
  /** Anchor point in % of the screen width: the piece's left edge, centre or right edge, per `align`. */
  x: number;
  /** Top edge in % of the screen height. */
  y: number;
  z: number;
  align: PieceAlign;
  /** Scale, 1 = the design's own size. */
  size: number;
  /** `#rrggbb`, or "" for the theme's text colour. */
  color: string;
  opacity: number;
};

export type GlassLayer = {
  on: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  opacity: number;
  noise: number;
};

export const ISLAND_EDGES = ["right", "left", "top", "bottom"] as const;
export const ISLAND_LABELS = ["auto", "pct", "days", "icon"] as const;
export const ISLAND_STYLES = ["black", "glass", "light"] as const;
export type IslandEdge = (typeof ISLAND_EDGES)[number];
export type IslandLabel = (typeof ISLAND_LABELS)[number];
export type IslandStyle = (typeof ISLAND_STYLES)[number];

/** Pieces that can show as a ring or meter in the island bar. */
export const ISLAND_ITEM_IDS = ["daysLife", "gridLife", "daysYear", "gridYear", "daysWeek", "countdown", "goal2", "goal3"] as const;
export type IslandItemId = (typeof ISLAND_ITEM_IDS)[number];

/** The island bar: one bar on a screen edge with its own list of rings and meters. */
export type IslandBar = {
  on: boolean;
  edge: IslandEdge;
  /** Centre of the bar along its edge, in % of that edge. For `top` it is the pill's horizontal centre. */
  pos: number;
  label: IslandLabel;
  style: IslandStyle;
  /** Noise over the glass style, 0..1. */
  noise: number;
  /** What the bar shows, in catalog order. Independent of the free pieces, so a number can be in both. */
  items: IslandItemId[];
  /** Also show the quote of the day as a pill. */
  quote: boolean;
};

export const THEME_IDS = ["midnight", "aurora", "ember", "mono", "paper", "forest", "sunset", "photo"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const LOCK_WIDGET_ROWS = ["none", "top", "bottom"] as const;
export type LockWidgetRow = (typeof LOCK_WIDGET_ROWS)[number];

export const QUOTE_SOURCES = ["builtin", "mine", "mix"] as const;
export const QUOTE_SHOWS = ["daily", "shuffle", "pin"] as const;
export type QuoteSource = (typeof QUOTE_SOURCES)[number];
export type QuoteShow = (typeof QUOTE_SHOWS)[number];
export type UserQuote = { text: string; author: string };
export type QuoteSettings = {
  source: QuoteSource;
  show: QuoteShow;
  /** Index into `list` for `show: "pin"`. */
  pin: number;
  list: UserQuote[];
};

export const MAX_QUOTES = 20;
export const MAX_QUOTE_CHARS = 140;
export const MAX_AUTHOR_CHARS = 40;
export const MAX_TEXT_CHARS = 60;
export const MAX_COUNTDOWN_LABEL = 40;

/**
 * A goal: a named end date, with an optional start date that turns the countdown into progress.
 * Without `start` it is a plain countdown (and counts up after the date).
 */
export type Goal = {
  label: string;
  /** YYYY-MM-DD, or "" for no start date. */
  start: string;
  /** The end date, YYYY-MM-DD, or "" when the goal is unset. */
  date: string;
  unit: GoalUnit;
  /** `#rrggbb`, or "" to follow the ring colour settings. */
  color: string;
};
export const GOAL_UNITS = ["days", "weeks"] as const;
export type GoalUnit = (typeof GOAL_UNITS)[number];
/** The goal pieces, in slot order: piece `countdown` shows goal 1, `goal2` goal 2, `goal3` goal 3. */
export const GOAL_PIECES = ["countdown", "goal2", "goal3"] as const;
export type GoalPieceId = (typeof GOAL_PIECES)[number];
export const MAX_GOALS = GOAL_PIECES.length;
export const EMPTY_GOAL: Goal = { label: "", start: "", date: "", unit: "days", color: "" };

/** Slot index of a goal piece, or -1. */
export function goalIndex(id: string): number {
  return (GOAL_PIECES as readonly string[]).indexOf(id);
}

export const RING_SHOWS = ["left", "used"] as const;
export const RING_COLOR_MODES = ["auto", "accent", "custom"] as const;
export const RING_ICONS = ["glyph", "number"] as const;
export type RingShow = (typeof RING_SHOWS)[number];
export type RingColorMode = (typeof RING_COLOR_MODES)[number];
export type RingIcon = (typeof RING_ICONS)[number];
export type RingKind = "life" | "year" | "week" | "goal";
/** How every ring (island bar, Ring designs, goal bars) is drawn, so ring, number and colour agree. */
export type RingSettings = {
  /** The arc and its label show the time left, or the time used. */
  show: RingShow;
  /** `auto`: by how much time is left. `accent`: the theme accent. `custom`: `colors`. */
  color: RingColorMode;
  /** Island rings carry a small picture, or their number. */
  icon: RingIcon;
  /** `#rrggbb` per ring for `color: "custom"`; "" falls back to the classic colour. */
  colors: Record<RingKind, string>;
};
export const DEFAULT_RINGS: RingSettings = { show: "left", color: "auto", icon: "glyph", colors: { life: "", year: "", week: "", goal: "" } };

export const QUOTE_WEIGHTS = ["regular", "bold"] as const;
export const TRI = ["auto", "on", "off"] as const;
export type QuoteWeight = (typeof QUOTE_WEIGHTS)[number];
export type Tri = (typeof TRI)[number];
/** Text styling of the quote piece. It belongs to the piece, so it stays when the quote changes. */
export type QuoteStyle = {
  weight: QuoteWeight;
  upper: boolean;
  /** Line width in points of a 393-point screen. */
  width: number;
  /** Line height as a multiple of the font size. */
  line: number;
  /** Extra letter spacing in points. */
  spacing: number;
  /** `auto` keeps each design's own choice. */
  author: Tri;
  mark: Tri;
  /** Words typed between *stars* take the accent colour. */
  emphasis: boolean;
};
export const DEFAULT_QUOTE_STYLE: QuoteStyle = { weight: "regular", upper: false, width: 300, line: 1.4, spacing: 0, author: "auto", mark: "auto", emphasis: true };

export type WallpaperConfig = {
  birthday: string;
  life: number;
  /** Minutes east of UTC. Controls when the wallpaper rolls over. */
  tz: number;
  width: number;
  height: number;
  theme: ThemeId;
  /** `#rrggbb`, or "" for the theme's own accent. */
  accent: string;
  /** The uploaded photo (used by the `photo` theme), or a legacy demo id. */
  bg: string;
  bgScale: number;
  bgX: number;
  bgY: number;
  /** Black wash over the photo, 0..0.7, so text stays readable. */
  photoDim: number;
  /** Soft shadow behind text pieces. */
  textShadow: boolean;
  /** Where the user's iOS lock-screen widget row sits. Only the editor uses it, to keep that area clear. */
  lock: { widgets: LockWidgetRow };
  glass: GlassLayer;
  island: IslandBar;
  quotes: QuoteSettings;
  quoteStyle: QuoteStyle;
  rings: RingSettings;
  /** Always `MAX_GOALS` slots; an unset slot has no `date`. */
  goals: Goal[];
  /** The "Your text" piece. */
  text: string;
  widgets: PlacedWidget[];
};

export type EditorLayer = "bg" | "filter" | "text";

/** A saved-to-cloud config. `id` is the public wallpaper handle; `editKey` is private. */
export type CloudRef = { id: string; editKey: string };

export const GRID_STEP = 5;

export const WIDGET_CATEGORIES: CatalogCategory[] = [
  {
    id: "life",
    label: "Life",
    items: [
      {
        id: "daysLife",
        label: "Days left in life",
        about: "How many days are left of the life expectancy.",
        variants: [
          { id: "hero", label: "Hero" },
          { id: "ring", label: "Ring" },
          { id: "bar", label: "Bar" },
        ],
      },
      {
        id: "gridLife",
        label: "Life grid",
        about: "One cell per year of life; lived years are filled.",
        variants: [
          { id: "squares", label: "Squares" },
          { id: "dots", label: "Dots" },
          { id: "decades", label: "Decades" },
        ],
      },
    ],
  },
  {
    id: "year",
    label: "Year",
    items: [
      {
        id: "daysYear",
        label: "Days left this year",
        about: "How much of the current year is left.",
        variants: [
          { id: "count", label: "Count" },
          { id: "bar", label: "Bar" },
        ],
      },
      {
        id: "gridYear",
        label: "Year grid",
        about: "Every day of the year as a cell (53 weeks x 7 days), or one bar per month.",
        variants: [
          { id: "graph", label: "Graph" },
          { id: "months", label: "Months" },
        ],
      },
    ],
  },
  {
    id: "week",
    label: "Week",
    items: [
      {
        id: "daysWeek",
        label: "Days left this week",
        about: "The seven days of this week, Monday first.",
        variants: [
          { id: "pills", label: "Pills" },
          { id: "dots", label: "Dots" },
          { id: "count", label: "Count" },
        ],
      },
    ],
  },
  {
    id: "today",
    label: "Today",
    items: [
      {
        id: "today",
        label: "Today",
        about: "The weekday and date, with the day number of the year.",
        variants: [
          { id: "big", label: "Big day" },
          { id: "compact", label: "Compact" },
        ],
      },
    ],
  },
  {
    id: "goals",
    label: "Goals",
    items: GOAL_PIECES.map((id, i) => ({
      id,
      label: `Goal ${i + 1}`,
      about: `Days left until goal ${i + 1} (\`goals[${i}]\`: a name, an end date and an optional start date), with progress when it has a start date.`,
      variants: [
        { id: "card", label: "Card" },
        { id: "ring", label: "Ring" },
        { id: "line", label: "Line" },
      ],
    })),
  },
  {
    id: "text",
    label: "Your text",
    items: [
      {
        id: "text",
        label: "Your text",
        about: "Your own words (set `text`).",
        variants: [
          { id: "headline", label: "Headline" },
          { id: "caps", label: "Small caps" },
        ],
      },
    ],
  },
  {
    id: "quote",
    label: "Quote",
    items: [
      {
        id: "quote",
        label: "Quote of the day",
        about: "A quote that changes daily: built-in Stoic quotes, your own, or both.",
        variants: [
          { id: "classic", label: "Classic" },
          { id: "card", label: "Card" },
          { id: "minimal", label: "Minimal" },
        ],
      },
    ],
  },
];

export const WIDGET_CATALOG: CatalogItem[] = WIDGET_CATEGORIES.flatMap((c) => c.items);

/** Designs from before the redesign, mapped to the closest new one so saved layouts and old links keep working. */
const LEGACY_VARIANTS: Partial<Record<WidgetId, Record<string, string>>> = {
  daysLife: { battery: "hero", big: "hero", stacked: "hero" },
  gridLife: { split: "squares", bars: "decades" },
  daysYear: { sentence: "count", big: "count", frac: "bar" },
  gridYear: { dots: "graph", compact: "graph" },
  daysWeek: { sentence: "count", big: "count" },
  quote: { italic: "minimal" },
};

/** The variant id that, before the island bar had its own item list, moved a piece into the bar. */
export const LEGACY_ISLAND_VARIANT = "island";

/** Legacy demo ids. `src` is an opaque id kept for URL stability; old links still carry it in `bg`. */
export const DEMO_BACKGROUNDS = [
  { id: "night", label: "Night", src: "/demo/night.svg", theme: "midnight" },
  { id: "ember", label: "Ember", src: "/demo/ember.svg", theme: "ember" },
  { id: "forest", label: "Forest", src: "/demo/forest.svg", theme: "forest" },
  { id: "slate", label: "Slate", src: "/demo/slate.svg", theme: "mono" },
] as const;

export const SCREEN_PRESETS = [
  { name: "iPhone 13 / 14", width: 1170, height: 2532 },
  { name: "iPhone 14/15 Pro", width: 1179, height: 2556 },
  { name: "iPhone 14/15 Pro Max", width: 1290, height: 2796 },
  { name: "iPhone 16 Pro", width: 1206, height: 2622 },
  { name: "iPhone 16 Pro Max", width: 1320, height: 2868 },
] as const;

export const MIN_CANVAS = 200;
export const MAX_CANVAS_WIDTH = 2000;
export const MAX_CANVAS_HEIGHT = 4000;

/**
 * Careful areas of the iPhone lock screen, in % of the screen (measured from a real lock screen).
 * iOS draws these over the wallpaper, so pieces should stay out of them. `widgetsBottom` is an estimate.
 */
export const SAFE_AREAS = {
  date: { top: 9.2, bottom: 12.8 },
  clock: { top: 13.6, bottom: 27.3 },
  widgetsTop: { top: 28.1, bottom: 38.5 },
  widgetsBottom: { top: 74.2, bottom: 84.6 },
  buttons: { top: 86.5, bottom: 94.8, left: [10, 28], right: [72, 90] },
} as const;

/** The band, in % of the height, where pieces are free of the clock, the widget row and the bottom buttons. */
export function freeBand(widgets: LockWidgetRow): { top: number; bottom: number } {
  return {
    top: widgets === "top" ? SAFE_AREAS.widgetsTop.bottom + 1.5 : SAFE_AREAS.clock.bottom + 1.5,
    bottom: widgets === "bottom" ? SAFE_AREAS.widgetsBottom.top - 1 : SAFE_AREAS.buttons.top - 1,
  };
}

/** Whole-hour offsets plus the common half/quarter-hour zones, in minutes east of UTC. */
export const TZ_PRESETS: number[] = [
  -720, -660, -600, -540, -480, -420, -360, -300, -240, -210, -180, -120, -60, 0,
  60, 120, 180, 210, 240, 270, 300, 330, 345, 360, 390, 420, 480, 540, 570, 600, 660, 720, 780, 840,
];

export function formatTz(minutes: number): string {
  const sign = minutes < 0 ? "−" : "+";
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `GMT${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

export const STORAGE_KEY = "lifecalendar-config";
export const SNAP_STORAGE_KEY = "lifecalendar-snap";
export const CLOUD_STORAGE_KEY = "lifecalendar-cloud";
export const UPLOAD_KEY_STORAGE_KEY = "lifecalendar-upload-key";

/** Shared by /api/bg (upload cap) and resolve-bg (fetch cap). Change both by changing this. */
export const MAX_BG_BYTES = 4 * 1024 * 1024;

export const CLOUD_ID_RE = /^[A-Za-z0-9_-]{12,40}$/;
export const CLOUD_KEY_RE = /^[A-Za-z0-9_-]{12,80}$/;
const BLOB_HOST_RE = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[^\s?#]+$/i;

export const DEFAULT_GLASS: GlassLayer = {
  on: false,
  x: 6,
  y: 34,
  w: 88,
  h: 44,
  radius: 48,
  opacity: 0.42,
  noise: 0.28,
};

export const DEFAULT_ISLAND: IslandBar = {
  on: true,
  edge: "right",
  pos: 52,
  label: "auto",
  style: "black",
  noise: 0.2,
  items: [],
  quote: false,
};

export const DEFAULT_QUOTES: QuoteSettings = { source: "builtin", show: "daily", pin: 0, list: [] };

export function defaultVariant(id: WidgetId): string {
  return WIDGET_CATALOG.find((item) => item.id === id)?.variants[0]?.id ?? "default";
}

export function isValidVariant(id: WidgetId, variant: string): boolean {
  return WIDGET_CATALOG.find((item) => item.id === id)?.variants.some((v) => v.id === variant) ?? false;
}

/** A piece with every field filled in. */
export function placed(id: WidgetId, patch: Partial<PlacedWidget> = {}): PlacedWidget {
  return { id, variant: defaultVariant(id), x: 50, y: 40, z: 1, align: "center", size: 1, color: "", opacity: 1, ...patch };
}

export const DEFAULT_CONFIG: WallpaperConfig = {
  birthday: "",
  life: 80,
  tz: DEFAULT_TZ_MINUTES,
  width: 1170,
  height: 2532,
  theme: "midnight",
  accent: "",
  bg: "/demo/night.svg",
  bgScale: 1,
  bgX: 50,
  bgY: 50,
  photoDim: 0.25,
  textShadow: true,
  lock: { widgets: "none" },
  glass: { ...DEFAULT_GLASS },
  island: { ...DEFAULT_ISLAND, items: [] },
  quotes: { ...DEFAULT_QUOTES, list: [] },
  quoteStyle: { ...DEFAULT_QUOTE_STYLE },
  rings: { ...DEFAULT_RINGS, colors: { ...DEFAULT_RINGS.colors } },
  goals: GOAL_PIECES.map(() => ({ ...EMPTY_GOAL })),
  text: "",
  widgets: [
    placed("daysLife", { variant: "hero", y: 31, z: 1 }),
    placed("gridLife", { variant: "squares", y: 44.5, z: 2 }),
    placed("gridYear", { variant: "graph", y: 58.5, z: 3 }),
    placed("quote", { variant: "classic", y: 70, z: 4 }),
  ],
};

function isWidgetId(value: unknown): value is WidgetId {
  return typeof value === "string" && (WIDGET_IDS as readonly string[]).includes(value);
}

export function isDemoBg(value: string): boolean {
  return DEMO_BACKGROUNDS.some((d) => d.src === value);
}

export function isBlobUrl(value: string): boolean {
  return BLOB_HOST_RE.test(value);
}

/**
 * The single choke point for what the wallpaper route will fetch and what the editor will put in an <img>.
 * Keep it an exact allowlist. Never add `data:`, `file:`, or a generic http(s) match here: it gates both a
 * browser <img src> and a server-side fetch on the Edge function.
 */
export function isBgPath(value: string): boolean {
  return isDemoBg(value) || isBlobUrl(value);
}

export function isCloudId(value: unknown): value is string {
  return typeof value === "string" && CLOUD_ID_RE.test(value);
}

export function isCloudKey(value: unknown): value is string {
  return typeof value === "string" && CLOUD_KEY_RE.test(value);
}

export function snapFromCenter(n: number, max: number): number {
  return clamp(50 + Math.round((n - 50) / GRID_STEP) * GRID_STEP, 0, max);
}

function normalizeGlass(raw: Partial<GlassLayer> | undefined): GlassLayer {
  return {
    on: raw?.on === undefined ? DEFAULT_GLASS.on : Boolean(raw.on),
    x: clamp(num(raw?.x, DEFAULT_GLASS.x), 0, 90),
    y: clamp(num(raw?.y, DEFAULT_GLASS.y), 0, 90),
    w: clamp(num(raw?.w, DEFAULT_GLASS.w), 8, 100),
    h: clamp(num(raw?.h, DEFAULT_GLASS.h), 8, 100),
    radius: clamp(num(raw?.radius, DEFAULT_GLASS.radius), 0, 120),
    opacity: clamp(num(raw?.opacity, DEFAULT_GLASS.opacity), 0.05, 0.9),
    noise: clamp(num(raw?.noise, DEFAULT_GLASS.noise), 0, 1),
  };
}

function isIslandItem(value: unknown): value is IslandItemId {
  return typeof value === "string" && (ISLAND_ITEM_IDS as readonly string[]).includes(value);
}

/** `legacyItems`: pieces that an older layout put in the bar by giving them the `island` design. */
function normalizeIsland(raw: Partial<IslandBar> | undefined, legacyItems: IslandItemId[], legacyQuote: boolean): IslandBar {
  const listed = Array.isArray(raw?.items) ? raw.items.filter(isIslandItem) : [];
  const wanted = new Set<IslandItemId>([...listed, ...legacyItems]);
  return {
    on: raw?.on === undefined ? DEFAULT_ISLAND.on : Boolean(raw.on),
    edge: pick(raw?.edge, ISLAND_EDGES, DEFAULT_ISLAND.edge),
    pos: clamp(num(raw?.pos, DEFAULT_ISLAND.pos), 0, 100),
    label: pick(raw?.label, ISLAND_LABELS, DEFAULT_ISLAND.label),
    style: pick(raw?.style, ISLAND_STYLES, DEFAULT_ISLAND.style),
    noise: clamp(num(raw?.noise, DEFAULT_ISLAND.noise), 0, 1),
    items: ISLAND_ITEM_IDS.filter((id) => wanted.has(id)),
    quote: Boolean(raw?.quote) || legacyQuote,
  };
}

function normalizeQuotes(raw: Partial<QuoteSettings> | undefined): QuoteSettings {
  const list: UserQuote[] = [];
  if (Array.isArray(raw?.list)) {
    for (const item of raw.list) {
      if (list.length >= MAX_QUOTES) break;
      const text = cleanQuoteText((item as Partial<UserQuote> | null)?.text, MAX_QUOTE_CHARS);
      if (text) list.push({ text, author: cleanText((item as Partial<UserQuote>).author, MAX_AUTHOR_CHARS) });
    }
  }
  return {
    source: pick(raw?.source, QUOTE_SOURCES, DEFAULT_QUOTES.source),
    show: pick(raw?.show, QUOTE_SHOWS, DEFAULT_QUOTES.show),
    pin: Math.round(clamp(num(raw?.pin, 0), 0, Math.max(0, list.length - 1))),
    list,
  };
}

function normalizeQuoteStyle(raw: Partial<QuoteStyle> | undefined): QuoteStyle {
  const d = DEFAULT_QUOTE_STYLE;
  return {
    weight: pick(raw?.weight, QUOTE_WEIGHTS, d.weight),
    upper: Boolean(raw?.upper),
    width: Math.round(clamp(num(raw?.width, d.width), 160, 360)),
    line: Math.round(clamp(num(raw?.line, d.line), 1, 2) * 100) / 100,
    spacing: Math.round(clamp(num(raw?.spacing, d.spacing), -1, 8) * 10) / 10,
    author: pick(raw?.author, TRI, d.author),
    mark: pick(raw?.mark, TRI, d.mark),
    emphasis: raw?.emphasis === undefined ? d.emphasis : Boolean(raw.emphasis),
  };
}

function normalizeRings(raw: Partial<RingSettings> | undefined): RingSettings {
  const colors = (raw?.colors ?? {}) as Partial<Record<RingKind, unknown>>;
  return {
    show: pick(raw?.show, RING_SHOWS, DEFAULT_RINGS.show),
    color: pick(raw?.color, RING_COLOR_MODES, DEFAULT_RINGS.color),
    icon: pick(raw?.icon, RING_ICONS, DEFAULT_RINGS.icon),
    colors: { life: hexOrEmpty(colors.life), year: hexOrEmpty(colors.year), week: hexOrEmpty(colors.week), goal: hexOrEmpty(colors.goal) },
  };
}

function normalizeGoal(raw: Partial<Goal> | null | undefined): Goal {
  const date = typeof raw?.date === "string" && isIsoDate(raw.date) ? raw.date : "";
  const start = typeof raw?.start === "string" && isIsoDate(raw.start) ? raw.start : "";
  return {
    label: cleanText(raw?.label, MAX_COUNTDOWN_LABEL),
    // A start on or after the end is no start at all.
    start: date && start && start < date ? start : "",
    date,
    unit: pick(raw?.unit, GOAL_UNITS, "days"),
    color: hexOrEmpty(raw?.color),
  };
}

/** `legacy`: the single countdown that layouts had before goals; it becomes goal 1. */
function normalizeGoals(raw: unknown, legacy: unknown): Goal[] {
  const list = Array.isArray(raw) ? raw : legacy && typeof legacy === "object" ? [legacy] : [];
  return GOAL_PIECES.map((_, i) => normalizeGoal(list[i] as Partial<Goal> | undefined));
}

/** Widgets as stored, minus any legacy `island` ones, which the caller moves into the island bar. */
export function normalizeWidgets(raw: unknown): PlacedWidget[] {
  if (!Array.isArray(raw)) return DEFAULT_CONFIG.widgets.map((w) => ({ ...w }));
  const seen = new Set<WidgetId>();
  const widgets: PlacedWidget[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || !isWidgetId(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    if (item.variant === LEGACY_ISLAND_VARIANT) continue;
    const asked = typeof item.variant === "string" ? (LEGACY_VARIANTS[item.id as WidgetId]?.[item.variant] ?? item.variant) : "";
    widgets.push({
      id: item.id,
      variant: isValidVariant(item.id, asked) ? asked : defaultVariant(item.id),
      x: clamp(num(item.x, 0), 0, 100),
      y: clamp(num(item.y, 0), 0, 95),
      z: num(item.z, widgets.length + 1),
      // Layouts from before `align` existed stored the left edge.
      align: pick(item.align, PIECE_ALIGNS, "left"),
      size: clamp(num(item.size, 1), 0.4, 2.5),
      color: hexOrEmpty(item.color),
      opacity: clamp(num(item.opacity, 1), 0.1, 1),
    });
  }
  return widgets;
}

function legacyIslandIds(raw: unknown): WidgetId[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === "object" && isWidgetId(item.id) && item.variant === LEGACY_ISLAND_VARIANT)
    .map((item) => item.id as WidgetId);
}

/** Coerce anything JSON-shaped into a valid config. Never throws. An invalid birthday becomes "". */
export function normalizeConfig(parsed: Partial<WallpaperConfig> | null | undefined): WallpaperConfig {
  const p = parsed && typeof parsed === "object" ? parsed : {};
  const bg = typeof p.bg === "string" && isBgPath(p.bg) ? p.bg : DEFAULT_CONFIG.bg;
  // A layout from before themes existed says what it looks like only through `bg`.
  const impliedTheme: ThemeId = isBlobUrl(bg) ? "photo" : (DEMO_BACKGROUNDS.find((d) => d.src === bg)?.theme ?? DEFAULT_CONFIG.theme);
  const legacy = legacyIslandIds(p.widgets);
  return {
    birthday: typeof p.birthday === "string" && isBirthday(p.birthday) ? p.birthday : "",
    life: Math.round(clamp(num(p.life, DEFAULT_CONFIG.life), 1, 120)),
    tz: Math.round(clamp(num(p.tz, DEFAULT_TZ_MINUTES), MIN_TZ_MINUTES, MAX_TZ_MINUTES)),
    width: Math.round(clamp(num(p.width, DEFAULT_CONFIG.width), MIN_CANVAS, MAX_CANVAS_WIDTH)),
    height: Math.round(clamp(num(p.height, DEFAULT_CONFIG.height), MIN_CANVAS, MAX_CANVAS_HEIGHT)),
    theme: pick(p.theme, THEME_IDS, impliedTheme),
    accent: hexOrEmpty(p.accent),
    bg,
    bgScale: clamp(num(p.bgScale, 1), 1, 3),
    bgX: clamp(num(p.bgX, 50), 0, 100),
    bgY: clamp(num(p.bgY, 50), 0, 100),
    photoDim: clamp(num(p.photoDim, DEFAULT_CONFIG.photoDim), 0, 0.7),
    textShadow: p.textShadow === undefined ? DEFAULT_CONFIG.textShadow : Boolean(p.textShadow),
    lock: { widgets: pick(p.lock?.widgets, LOCK_WIDGET_ROWS, "none") },
    glass: normalizeGlass(p.glass),
    island: normalizeIsland(p.island, legacy.filter(isIslandItem), legacy.includes("quote")),
    quotes: normalizeQuotes(p.quotes),
    quoteStyle: normalizeQuoteStyle(p.quoteStyle),
    rings: normalizeRings(p.rings),
    goals: normalizeGoals(p.goals, (p as { countdown?: unknown }).countdown),
    text: cleanText(p.text, MAX_TEXT_CHARS),
    widgets: normalizeWidgets(p.widgets),
  };
}

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  const pad = value.length % 4 === 0 ? "" : "=".repeat(4 - (value.length % 4));
  const b64 = value.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Normalizes first, so the encoded URL always matches what `decodeConfig` will produce. */
export function encodeConfig(config: WallpaperConfig): string {
  return toBase64Url(JSON.stringify(normalizeConfig(config)));
}

/** Returns null for garbage, and for any config without a valid birthday. */
export function decodeConfig(value: string): WallpaperConfig | null {
  try {
    const parsed = JSON.parse(fromBase64Url(value)) as Partial<WallpaperConfig>;
    if (typeof parsed?.birthday !== "string" || !isBirthday(parsed.birthday)) return null;
    return normalizeConfig(parsed);
  } catch {
    return null;
  }
}

/** Stateless wallpaper URL: the whole layout travels in the query string. */
export function wallpaperUrl(origin: string, config: WallpaperConfig, apiKey?: string | null): string {
  return `${origin}/api/life?c=${encodeConfig(config)}${keyParam(apiKey)}`;
}

/**
 * Stable wallpaper URL for a cloud-saved config. It can only render, but with SITE_PASSWORD set it carries
 * the site-wide access key, which renders any wallpaper: share it only with people you trust.
 */
export function cloudWallpaperUrl(origin: string, id: string, apiKey?: string | null): string {
  return `${origin}/api/life?u=${encodeURIComponent(id)}${keyParam(apiKey)}`;
}

/** `&key=...` when the deployment has a SITE_PASSWORD, else nothing. */
function keyParam(apiKey?: string | null): string {
  return apiKey ? `&key=${encodeURIComponent(apiKey)}` : "";
}

/** Private edit link. Anyone holding it can change the layout. */
export function editUrl(origin: string, ref: CloudRef): string {
  return `${origin}/settings?u=${encodeURIComponent(ref.id)}&k=${encodeURIComponent(ref.editKey)}`;
}
