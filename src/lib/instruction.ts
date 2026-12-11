// The "instruction": a friendly JSON description of a layout, written by a person or an AI, pasted into
// Import layout. Parsing is forgiving: anything unknown is skipped and reported, never fatal.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).
import {
  DEFAULT_ISLAND,
  ISLAND_EDGES,
  ISLAND_ITEM_IDS,
  ISLAND_STYLES,
  LEGACY_ISLAND_VARIANT,
  PIECE_ALIGNS,
  SCREEN_PRESETS,
  THEME_IDS,
  WIDGET_CATALOG,
  WIDGET_IDS,
  clamp,
  defaultVariant,
  freeBand,
  hexOrEmpty,
  isValidVariant,
  normalizeConfig,
  num,
  type IslandItemId,
  type IslandLabel,
  type LockWidgetRow,
  type PlacedWidget,
  type WallpaperConfig,
  type WidgetId,
  EMPTY_GOAL,
  MAX_GOALS,
} from "./config.ts";
import { THEMES } from "./themes.ts";

export const INSTRUCTION_VERSION = 2;

/** Roughly how tall each piece is at size 100, in % of the screen height. Used to keep imports out of careful areas. */
export const PIECE_HEIGHTS: Record<WidgetId, number> = {
  daysLife: 9.5,
  gridLife: 11.5,
  daysYear: 9.5,
  gridYear: 5.5,
  daysWeek: 6,
  today: 8,
  countdown: 18,
  goal2: 18,
  goal3: 18,
  text: 5,
  quote: 8,
};

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const lower = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");

const WIDGET_ROW_OUT: Record<LockWidgetRow, string> = { none: "none", top: "under-clock", bottom: "bottom" };
const LABEL_OUT: Record<IslandLabel, string> = { auto: "auto", pct: "percent", days: "days", icon: "icon" };

function pieceLabel(id: WidgetId): string {
  return WIDGET_CATALOG.find((item) => item.id === id)?.label ?? id;
}

/** The layout as an instruction: everything about how the wallpaper looks, nothing personal (no birthday, no photo URL). */
export function toInstruction(config: WallpaperConfig): Json {
  const screen = SCREEN_PRESETS.find((s) => s.width === config.width && s.height === config.height);
  return {
    version: INSTRUCTION_VERSION,
    screen: screen ? screen.name : { width: config.width, height: config.height },
    lockScreen: { widgets: WIDGET_ROW_OUT[config.lock.widgets] },
    theme: { name: config.theme, accent: config.accent || null, photoDim: Math.round(config.photoDim * 100), shadow: config.textShadow },
    island: {
      on: config.island.on,
      edge: config.island.edge,
      position: Math.round(config.island.pos * 10) / 10,
      label: LABEL_OUT[config.island.label],
      style: config.island.style,
      noise: Math.round(config.island.noise * 100),
      items: config.island.items,
      quote: config.island.quote,
    },
    pieces: config.widgets.map((w) => ({
      piece: w.id,
      design: w.variant,
      x: Math.round(w.x * 10) / 10,
      y: Math.round(w.y * 10) / 10,
      align: w.align,
      size: Math.round(w.size * 100),
      color: w.color || null,
      opacity: Math.round(w.opacity * 100),
    })),
    quotes: { source: config.quotes.source, show: config.quotes.show, pin: config.quotes.pin, list: config.quotes.list },
    quoteStyle: config.quoteStyle,
    rings: { show: config.rings.show, color: config.rings.color, icon: config.rings.icon, colors: config.rings.colors },
    goals: config.goals.map((g) => ({ name: g.label, start: g.start || null, end: g.date || null, unit: g.unit, color: g.color || null })),
    text: config.text,
    glass: {
      on: config.glass.on,
      x: config.glass.x,
      y: config.glass.y,
      width: config.glass.w,
      height: config.glass.h,
      radius: config.glass.radius,
      opacity: Math.round(config.glass.opacity * 100),
      noise: Math.round(config.glass.noise * 100),
    },
  };
}

export type ImportResult =
  | { ok: true; config: WallpaperConfig; /** What the layout will be, in plain words. */ summary: string[]; /** What was skipped or changed. */ notes: string[] }
  | { ok: false; error: string };

/** Pull the JSON object out of pasted text: tolerates ```json fences and prose around it. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object found");
  return JSON.parse(text.slice(start, end + 1));
}

/** A percentage that may have been written as 0..1 or as 0..100. */
function percent(value: unknown, fallback: number, smallIsFraction: number): number {
  const n = num(value, NaN);
  if (!Number.isFinite(n)) return fallback;
  return n <= smallIsFraction ? n : n / 100;
}

function readWidgetRow(value: unknown, fallback: LockWidgetRow): LockWidgetRow {
  const v = lower(value).replace(/[\s_]+/g, "-");
  if (v === "none" || v === "off" || v === "no") return "none";
  if (v === "under-clock" || v === "top" || v === "below-clock") return "top";
  if (v === "bottom") return "bottom";
  return fallback;
}

function readLabel(value: unknown, fallback: IslandLabel): IslandLabel {
  const v = lower(value);
  if (v === "auto") return "auto";
  if (v === "percent" || v === "pct" || v === "%") return "pct";
  if (v === "days" || v === "days-left" || v === "days left") return "days";
  if (v === "icon" || v === "icon-only" || v === "none") return "icon";
  return fallback;
}

/**
 * Turn pasted text into a config. `base` supplies what an instruction never carries: the birthday, life
 * expectancy, timezone and the uploaded photo. Sections the instruction leaves out are kept from `base`.
 */
export function parseInstruction(text: string, base: WallpaperConfig): ImportResult {
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch {
    return { ok: false, error: "This is not valid JSON. Paste the whole block, from { to }." };
  }
  if (!isObject(raw)) return { ok: false, error: "The JSON must be an object: { … }." };

  const notes: string[] = [];
  const next: WallpaperConfig = structuredClone(base);

  // screen
  if (typeof raw.screen === "string") {
    const want = lower(raw.screen).replace(/\s+/g, "");
    const preset = SCREEN_PRESETS.find((s) => s.name.toLowerCase().replace(/\s+/g, "") === want) ?? SCREEN_PRESETS.find((s) => s.name.toLowerCase().replace(/\s+/g, "").includes(want));
    if (preset) Object.assign(next, { width: preset.width, height: preset.height });
    else notes.push(`Unknown screen “${raw.screen}”; kept the current screen size.`);
  } else if (isObject(raw.screen)) {
    next.width = num(raw.screen.width, next.width);
    next.height = num(raw.screen.height, next.height);
  }

  // lock screen
  if (isObject(raw.lockScreen)) next.lock = { widgets: readWidgetRow(raw.lockScreen.widgets, next.lock.widgets) };

  // theme
  const theme = isObject(raw.theme) ? raw.theme : typeof raw.theme === "string" ? { name: raw.theme } : null;
  if (theme) {
    const name = lower(theme.name);
    if (name) {
      if ((THEME_IDS as readonly string[]).includes(name)) next.theme = name as WallpaperConfig["theme"];
      else notes.push(`Unknown theme “${String(theme.name)}”; kept ${THEMES[next.theme].label}.`);
    }
    if (theme.accent !== undefined) {
      next.accent = hexOrEmpty(theme.accent);
      if (theme.accent && !next.accent) notes.push(`Accent “${String(theme.accent)}” is not a #rrggbb colour; using the theme's accent.`);
    }
    if (theme.photoDim !== undefined) next.photoDim = percent(theme.photoDim, next.photoDim, 0.7);
    if (theme.shadow !== undefined) next.textShadow = Boolean(theme.shadow);
  }

  // island bar
  const islandItems = new Set<IslandItemId>(isObject(raw.island) || raw.pieces !== undefined ? [] : next.island.items);
  if (isObject(raw.island)) {
    const i = raw.island;
    const edge = lower(i.edge);
    const style = lower(i.style);
    next.island = {
      ...next.island,
      on: i.on === undefined ? true : Boolean(i.on),
      edge: (ISLAND_EDGES as readonly string[]).includes(edge) ? (edge as typeof next.island.edge) : next.island.edge,
      pos: clamp(num(i.position ?? i.pos, next.island.pos), 0, 100),
      label: readLabel(i.label, next.island.label),
      style: (ISLAND_STYLES as readonly string[]).includes(style) ? (style as typeof next.island.style) : next.island.style,
      noise: percent(i.noise, next.island.noise, 1),
      quote: Boolean(i.quote),
    };
    if (Array.isArray(i.items)) {
      for (const item of i.items) {
        if ((ISLAND_ITEM_IDS as readonly string[]).includes(String(item))) islandItems.add(item as IslandItemId);
        else notes.push(`“${String(item)}” cannot go in the island bar; skipped.`);
      }
    }
  }

  // pieces
  if (Array.isArray(raw.pieces)) {
    const band = freeBand(next.lock.widgets);
    const seen = new Set<WidgetId>();
    const pieces: PlacedWidget[] = [];
    for (const entry of raw.pieces) {
      if (!isObject(entry)) continue;
      const id = String(entry.piece ?? entry.id ?? "");
      if (!(WIDGET_IDS as readonly string[]).includes(id)) {
        notes.push(`Unknown piece “${id}”; skipped.${lower(id) === "clock" || lower(id) === "date" ? " The lock-screen clock and date are drawn by iOS, not the wallpaper." : ""}`);
        continue;
      }
      const piece = id as WidgetId;
      const design = lower(entry.design ?? entry.variant);
      if (design === LEGACY_ISLAND_VARIANT) {
        if ((ISLAND_ITEM_IDS as readonly string[]).includes(piece)) islandItems.add(piece as IslandItemId);
        else if (piece === "quote") next.island = { ...next.island, quote: true };
        else notes.push(`${pieceLabel(piece)} has no island design; skipped.`);
        continue;
      }
      if (seen.has(piece)) {
        notes.push(`${pieceLabel(piece)} appears twice; kept the first one.`);
        continue;
      }
      seen.add(piece);
      let variant = design;
      if (!isValidVariant(piece, variant)) {
        if (variant) notes.push(`${pieceLabel(piece)} has no “${variant}” design; used ${defaultVariant(piece)}.`);
        variant = defaultVariant(piece);
      }
      const align = lower(entry.align);
      const size = clamp(percent(entry.size, 1, 3), 0.4, 2.5);
      const height = PIECE_HEIGHTS[piece] * size;
      const askedY = clamp(num(entry.y, band.top), 0, 95);
      const y = clamp(askedY, band.top, Math.max(band.top, band.bottom - height));
      if (Math.abs(y - askedY) > 0.5) notes.push(`${pieceLabel(piece)} was at ${Math.round(askedY)}% down, inside a careful area; moved to ${Math.round(y)}%.`);
      pieces.push({
        id: piece,
        variant,
        x: clamp(num(entry.x, 50), 0, 100),
        y,
        z: pieces.length + 1,
        align: (PIECE_ALIGNS as readonly string[]).includes(align) ? (align as PlacedWidget["align"]) : "center",
        size,
        color: hexOrEmpty(entry.color),
        opacity: clamp(percent(entry.opacity, 1, 1), 0.1, 1),
      });
    }
    next.widgets = pieces;
  }
  next.island = { ...next.island, items: ISLAND_ITEM_IDS.filter((id) => islandItems.has(id)) };

  // quotes, countdown, text, glass: normalizeConfig validates their contents
  if (isObject(raw.quotes)) next.quotes = { ...next.quotes, ...(raw.quotes as object) } as WallpaperConfig["quotes"];
  if (isObject(raw.quoteStyle)) next.quoteStyle = { ...next.quoteStyle, ...(raw.quoteStyle as object) } as WallpaperConfig["quoteStyle"];
  if (isObject(raw.rings)) {
    const colors = isObject(raw.rings.colors) ? raw.rings.colors : {};
    next.rings = { ...next.rings, ...(raw.rings as object), colors: { ...next.rings.colors, ...(colors as object) } } as WallpaperConfig["rings"];
  }
  // Goals: `name`/`end` in the instruction, `label`/`date` in the config. The old single `countdown` is goal 1.
  const goalsIn = Array.isArray(raw.goals) ? raw.goals : isObject(raw.countdown) ? [raw.countdown] : null;
  if (goalsIn) {
    if (goalsIn.length > MAX_GOALS) notes.push(`Kept the first ${MAX_GOALS} of ${goalsIn.length} goals.`);
    next.goals = next.goals.map((old, i) => {
      const g = goalsIn[i];
      if (!isObject(g)) return Array.isArray(raw.goals) ? { ...EMPTY_GOAL } : old;
      const start = typeof g.start === "string" ? g.start : "";
      const date = typeof (g.end ?? g.date) === "string" ? String(g.end ?? g.date) : "";
      if (start && date && start >= date) notes.push(`Goal ${i + 1} starts on or after its end date; the start date was dropped.`);
      return { ...EMPTY_GOAL, label: String(g.name ?? g.label ?? ""), start, date, unit: lower(g.unit) === "weeks" ? "weeks" : "days", color: hexOrEmpty(g.color) };
    });
  }
  if (typeof raw.text === "string") next.text = raw.text;
  if (isObject(raw.glass)) {
    const g = raw.glass;
    next.glass = {
      on: g.on === undefined ? next.glass.on : Boolean(g.on),
      x: num(g.x, next.glass.x),
      y: num(g.y, next.glass.y),
      w: num(g.width ?? g.w, next.glass.w),
      h: num(g.height ?? g.h, next.glass.h),
      radius: num(g.radius, next.glass.radius),
      opacity: percent(g.opacity, next.glass.opacity, 1),
      noise: percent(g.noise, next.glass.noise, 1),
    };
  }

  const config = normalizeConfig(next);
  if (isObject(raw.quotes) && Array.isArray(raw.quotes.list) && raw.quotes.list.length > config.quotes.list.length) {
    notes.push(`Kept ${config.quotes.list.length} of ${raw.quotes.list.length} quotes (empty ones and anything past 20 are dropped).`);
  }
  return { ok: true, config, summary: summarize(config), notes };
}

/** A few plain lines describing a layout, for the import preview. */
export function summarize(config: WallpaperConfig): string[] {
  const lines: string[] = [`Theme: ${THEMES[config.theme].label}${config.accent ? `, accent ${config.accent}` : ""}`];
  lines.push(`Widgets on your lock screen: ${config.lock.widgets === "none" ? "none" : config.lock.widgets === "top" ? "under the clock" : "at the bottom"}`);
  if (config.widgets.length) lines.push(`${config.widgets.length} ${config.widgets.length === 1 ? "piece" : "pieces"}: ${config.widgets.map((w) => `${pieceLabel(w.id)} (${w.variant})`).join(", ")}`);
  else lines.push("No free pieces");
  if (config.island.on && (config.island.items.length || config.island.quote)) {
    lines.push(`Island bar on the ${config.island.edge} edge: ${[...config.island.items.map(pieceLabel), ...(config.island.quote ? ["quote pill"] : [])].join(", ")}`);
  }
  if (config.quotes.list.length) lines.push(`${config.quotes.list.length} ${config.quotes.list.length === 1 ? "quote" : "quotes"} of your own (${config.quotes.source})`);
  config.goals.forEach((g, i) => {
    if (g.date) lines.push(`Goal ${i + 1}: ${g.label || "your goal"}, ${g.start ? `${g.start} to ` : "until "}${g.date}`);
  });
  lines.push(`Rings show time ${config.rings.show}, colour ${config.rings.color === "auto" ? "by time left" : config.rings.color === "accent" ? "accent" : "your own"}`);
  if (config.text) lines.push(`Your text: “${config.text}”`);
  return lines;
}

export { DEFAULT_ISLAND };
