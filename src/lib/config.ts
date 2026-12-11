// `.ts` extension on purpose: this module and ./time.ts are loaded directly by
// `node --test` (no bundler), which needs explicit extensions.
import { DEFAULT_TZ_MINUTES, MAX_TZ_MINUTES, MIN_TZ_MINUTES, isBirthday } from "./time.ts";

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

export const WIDGET_IDS = [
  "daysLife",
  "gridLife",
  "daysYear",
  "gridYear",
  "daysWeek",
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
  variants: WidgetVariant[];
};

export type CatalogCategory = {
  id: string;
  label: string;
  items: CatalogItem[];
};

export type PlacedWidget = {
  id: WidgetId;
  variant: string;
  x: number;
  y: number;
  z: number;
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
export const ISLAND_LABELS = ["pct", "days", "icon"] as const;
export const ISLAND_STYLES = ["black", "glass", "light"] as const;
export type IslandEdge = (typeof ISLAND_EDGES)[number];
export type IslandLabel = (typeof ISLAND_LABELS)[number];
export type IslandStyle = (typeof ISLAND_STYLES)[number];

/** The island bar: one bar on a screen edge that holds every piece whose variant is `island`. */
export type IslandBar = {
  on: boolean;
  edge: IslandEdge;
  /** Centre of the bar along its edge, in % of that edge. For `top` it is the pill's horizontal centre. */
  pos: number;
  label: IslandLabel;
  style: IslandStyle;
  /** Noise over the glass style, 0..1. */
  noise: number;
};

/** The variant id that moves a piece into the island bar. Every catalog item has it. */
export const ISLAND_VARIANT = "island";

export type WallpaperConfig = {
  birthday: string;
  life: number;
  /** Minutes east of UTC. Controls when the wallpaper rolls over. */
  tz: number;
  width: number;
  height: number;
  bg: string;
  bgScale: number;
  bgX: number;
  bgY: number;
  glass: GlassLayer;
  island: IslandBar;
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
        variants: [
          { id: "battery", label: "Battery" },
          { id: "big", label: "Big number" },
          { id: "stacked", label: "Stacked" },
          { id: ISLAND_VARIANT, label: "Island" },
        ],
      },
      {
        id: "gridLife",
        label: "Life grid",
        variants: [
          { id: "split", label: "Split circles" },
          { id: "dots", label: "Dots" },
          { id: "bars", label: "Bars" },
          { id: ISLAND_VARIANT, label: "Island" },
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
        variants: [
          { id: "sentence", label: "Sentence" },
          { id: "big", label: "Big number" },
          { id: "frac", label: "Fraction" },
          { id: ISLAND_VARIANT, label: "Island" },
        ],
      },
      {
        id: "gridYear",
        label: "Year grid",
        variants: [
          { id: "dots", label: "Dots" },
          { id: "compact", label: "Compact" },
          { id: "months", label: "Months" },
          { id: ISLAND_VARIANT, label: "Island" },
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
        variants: [
          { id: "sentence", label: "Sentence" },
          { id: "big", label: "Big number" },
          { id: "pills", label: "Day pills" },
          { id: ISLAND_VARIANT, label: "Island" },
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
        variants: [
          { id: "classic", label: "Classic" },
          { id: "card", label: "Card" },
          { id: "italic", label: "Italic" },
          { id: ISLAND_VARIANT, label: "Island" },
        ],
      },
    ],
  },
];

export const WIDGET_CATALOG: CatalogItem[] = WIDGET_CATEGORIES.flatMap((c) => c.items);

/** `src` is an opaque id kept for URL stability; both renderers paint the gradient, no file is loaded. */
export const DEMO_BACKGROUNDS = [
  { id: "night", label: "Night", src: "/demo/night.svg", from: "#070b14", to: "#24183a" },
  { id: "ember", label: "Ember", src: "/demo/ember.svg", from: "#140805", to: "#6a2e14" },
  { id: "forest", label: "Forest", src: "/demo/forest.svg", from: "#06140f", to: "#1c4a38" },
  { id: "slate", label: "Slate", src: "/demo/slate.svg", from: "#0c1016", to: "#3a4658" },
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
  on: true,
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
  label: "pct",
  style: "black",
  noise: 0.2,
};

export function defaultVariant(id: WidgetId): string {
  return WIDGET_CATALOG.find((item) => item.id === id)?.variants[0]?.id ?? "default";
}

export function isValidVariant(id: WidgetId, variant: string): boolean {
  return WIDGET_CATALOG.find((item) => item.id === id)?.variants.some((v) => v.id === variant) ?? false;
}

export const DEFAULT_CONFIG: WallpaperConfig = {
  birthday: "",
  life: 80,
  tz: DEFAULT_TZ_MINUTES,
  width: 1170,
  height: 2532,
  bg: "/demo/night.svg",
  bgScale: 1,
  bgX: 50,
  bgY: 50,
  glass: { ...DEFAULT_GLASS },
  island: { ...DEFAULT_ISLAND },
  widgets: [
    { id: "daysLife", variant: "battery", x: 8, y: 38, z: 1 },
    { id: "gridLife", variant: "split", x: 20, y: 46, z: 2 },
    { id: "quote", variant: "classic", x: 8, y: 58, z: 3 },
    { id: "daysYear", variant: "sentence", x: 10, y: 70, z: 4 },
    { id: "gridYear", variant: "dots", x: 28, y: 76, z: 5 },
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

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function normalizeIsland(raw: Partial<IslandBar> | undefined): IslandBar {
  return {
    on: raw?.on === undefined ? DEFAULT_ISLAND.on : Boolean(raw.on),
    edge: pick(raw?.edge, ISLAND_EDGES, DEFAULT_ISLAND.edge),
    pos: clamp(num(raw?.pos, DEFAULT_ISLAND.pos), 0, 100),
    label: pick(raw?.label, ISLAND_LABELS, DEFAULT_ISLAND.label),
    style: pick(raw?.style, ISLAND_STYLES, DEFAULT_ISLAND.style),
    noise: clamp(num(raw?.noise, DEFAULT_ISLAND.noise), 0, 1),
  };
}

export function normalizeWidgets(raw: unknown): PlacedWidget[] {
  if (!Array.isArray(raw)) return DEFAULT_CONFIG.widgets.map((w) => ({ ...w }));
  const seen = new Set<WidgetId>();
  const widgets: PlacedWidget[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || !isWidgetId(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    const variant = typeof item.variant === "string" && isValidVariant(item.id, item.variant)
      ? item.variant
      : defaultVariant(item.id);
    widgets.push({
      id: item.id,
      variant,
      x: clamp(num(item.x, 0), 0, 95),
      y: clamp(num(item.y, 0), 0, 95),
      z: num(item.z, widgets.length + 1),
    });
  }
  return widgets;
}

/** Coerce anything JSON-shaped into a valid config. Never throws. An invalid birthday becomes "". */
export function normalizeConfig(parsed: Partial<WallpaperConfig> | null | undefined): WallpaperConfig {
  const p = parsed && typeof parsed === "object" ? parsed : {};
  const bg = typeof p.bg === "string" && isBgPath(p.bg) ? p.bg : DEFAULT_CONFIG.bg;
  return {
    birthday: typeof p.birthday === "string" && isBirthday(p.birthday) ? p.birthday : "",
    life: Math.round(clamp(num(p.life, DEFAULT_CONFIG.life), 1, 120)),
    tz: Math.round(clamp(num(p.tz, DEFAULT_TZ_MINUTES), MIN_TZ_MINUTES, MAX_TZ_MINUTES)),
    width: Math.round(clamp(num(p.width, DEFAULT_CONFIG.width), MIN_CANVAS, MAX_CANVAS_WIDTH)),
    height: Math.round(clamp(num(p.height, DEFAULT_CONFIG.height), MIN_CANVAS, MAX_CANVAS_HEIGHT)),
    bg,
    bgScale: clamp(num(p.bgScale, 1), 1, 3),
    bgX: clamp(num(p.bgX, 50), 0, 100),
    bgY: clamp(num(p.bgY, 50), 0, 100),
    glass: normalizeGlass(p.glass),
    island: normalizeIsland(p.island),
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
