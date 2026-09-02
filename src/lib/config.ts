import { clamp } from "./math";

export { clamp } from "./math";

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
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  opacity: number;
  noise: number;
};

export type WallpaperConfig = {
  birthday: string;
  life: number;
  width: number;
  height: number;
  bg: string;
  bgScale: number;
  bgX: number;
  bgY: number;
  glass: GlassLayer;
  widgets: PlacedWidget[];
};

export type EditorLayer = "bg" | "filter" | "text";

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
        ],
      },
      {
        id: "gridLife",
        label: "Life grid",
        variants: [
          { id: "split", label: "Split circles" },
          { id: "dots", label: "Dots" },
          { id: "bars", label: "Bars" },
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
        ],
      },
      {
        id: "gridYear",
        label: "Year grid",
        variants: [
          { id: "dots", label: "Dots" },
          { id: "compact", label: "Compact" },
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
        variants: [
          { id: "sentence", label: "Sentence" },
          { id: "big", label: "Big number" },
          { id: "pills", label: "Day pills" },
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
        ],
      },
    ],
  },
];

export const WIDGET_CATALOG: CatalogItem[] = WIDGET_CATEGORIES.flatMap((c) => c.items);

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
] as const;

export const STORAGE_KEY = "lifecalendar-config";
export const SNAP_STORAGE_KEY = "lifecalendar-snap";

export const DEFAULT_GLASS: GlassLayer = {
  x: 6,
  y: 34,
  w: 88,
  h: 44,
  radius: 48,
  opacity: 0.42,
  noise: 0.28,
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
  width: 1170,
  height: 2532,
  bg: "/demo/night.svg",
  bgScale: 1,
  bgX: 50,
  bgY: 50,
  glass: { ...DEFAULT_GLASS },
  widgets: [
    { id: "daysLife", variant: "battery", x: 8, y: 38, z: 1 },
    { id: "gridLife", variant: "split", x: 20, y: 46, z: 2 },
    { id: "quote", variant: "classic", x: 8, y: 58, z: 3 },
    { id: "daysYear", variant: "sentence", x: 10, y: 70, z: 4 },
    { id: "gridYear", variant: "dots", x: 28, y: 76, z: 5 },
  ],
};

function isWidgetId(value: string): value is WidgetId {
  return (WIDGET_IDS as readonly string[]).includes(value);
}

export function isBgPath(value: string): boolean {
  return /^https?:\/\//i.test(value) || value.startsWith("/demo/");
}

export function snapFromCenter(n: number, max: number): number {
  return clamp(50 + Math.round((n - 50) / GRID_STEP) * GRID_STEP, 0, max);
}

function normalizeGlass(raw: Partial<GlassLayer> | undefined): GlassLayer {
  return {
    x: clamp(Number(raw?.x) || DEFAULT_GLASS.x, 0, 90),
    y: clamp(Number(raw?.y) || DEFAULT_GLASS.y, 0, 90),
    w: clamp(Number(raw?.w) || DEFAULT_GLASS.w, 8, 100),
    h: clamp(Number(raw?.h) || DEFAULT_GLASS.h, 8, 100),
    radius: clamp(Number(raw?.radius) || DEFAULT_GLASS.radius, 0, 120),
    opacity: clamp(Number(raw?.opacity) || DEFAULT_GLASS.opacity, 0.05, 0.9),
    noise: clamp(Number.isFinite(Number(raw?.noise)) ? Number(raw?.noise) : DEFAULT_GLASS.noise, 0, 1),
  };
}

export function normalizeWidgets(raw: unknown): PlacedWidget[] {
  if (!Array.isArray(raw)) return DEFAULT_CONFIG.widgets;
  const seen = new Set<WidgetId>();
  const widgets: PlacedWidget[] = [];
  for (const item of raw) {
    if (!item || !isWidgetId(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    const variant = typeof item.variant === "string" && isValidVariant(item.id, item.variant)
      ? item.variant
      : defaultVariant(item.id);
    widgets.push({
      id: item.id,
      variant,
      x: clamp(Number(item.x) || 0, 0, 95),
      y: clamp(Number(item.y) || 0, 0, 95),
      z: Number.isFinite(Number(item.z)) ? Number(item.z) : widgets.length + 1,
    });
  }
  return widgets;
}

export function normalizeConfig(parsed: Partial<WallpaperConfig>): WallpaperConfig {
  const bg = typeof parsed.bg === "string" && isBgPath(parsed.bg) ? parsed.bg : DEFAULT_CONFIG.bg;
  return {
    birthday: typeof parsed.birthday === "string" ? parsed.birthday : "",
    life: clamp(Number(parsed.life) || 80, 1, 120),
    width: Math.round(clamp(Number(parsed.width) || 1170, 200, 2000)),
    height: Math.round(clamp(Number(parsed.height) || 2532, 200, 4000)),
    bg,
    bgScale: clamp(Number(parsed.bgScale) || 1, 1, 3),
    bgX: clamp(Number.isFinite(Number(parsed.bgX)) ? Number(parsed.bgX) : 50, 0, 100),
    bgY: clamp(Number.isFinite(Number(parsed.bgY)) ? Number(parsed.bgY) : 50, 0, 100),
    glass: normalizeGlass(parsed.glass),
    widgets: normalizeWidgets(parsed.widgets),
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

export function encodeConfig(config: WallpaperConfig): string {
  return toBase64Url(JSON.stringify(config));
}

export function decodeConfig(value: string): WallpaperConfig | null {
  try {
    const parsed = JSON.parse(fromBase64Url(value)) as Partial<WallpaperConfig>;
    if (typeof parsed.birthday !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.birthday)) {
      return null;
    }
    return normalizeConfig(parsed);
  } catch {
    return null;
  }
}

export function wallpaperUrl(origin: string, config: WallpaperConfig): string {
  return `${origin}/api/life?c=${encodeConfig(config)}`;
}
