// Pure layout maths for the island bar, shared by the PNG renderer and the editor preview.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).
import { clamp, goalIndex, type Goal, type IslandBar, type IslandLabel, type RingKind, type RingSettings, type WidgetId } from "./config.ts";
import { goalLeft, goalState, ringArc, ringColor } from "./rings.ts";
import { dateParts, type LifeStats } from "./time.ts";

export type IslandItem =
  | {
      id: WidgetId;
      kind: "ring";
      icon: RingKind;
      color: string;
      /** The arc, as fractions of a turn clockwise from 12 o'clock. */
      from: number;
      to: number;
      /** Share of the time left, 0..1 (1 when it cannot be measured). */
      left: number;
      label: string;
      /** The number drawn inside the ring in place of the picture, or "". */
      center: string;
      /** Monday-based weekday for the week picture. */
      weekDay: number;
    }
  | { id: WidgetId; kind: "meter"; color: string; segments: number; filled: number; label: string };

/** What the island bar needs besides today's numbers. */
export type RingContext = { label: IslandLabel; rings: RingSettings; goals: Goal[]; accent: string };

/** The rings and meters the bar shows, in the bar's own (catalog) order. */
export function islandItems(config: { island: IslandBar; rings: RingSettings; goals: Goal[] }, stats: LifeStats, accent: string): IslandItem[] {
  const ctx: RingContext = { label: config.island.label, rings: config.rings, goals: config.goals, accent };
  return config.island.items.map((id) => islandItem(id, stats, ctx)).filter((item): item is IslandItem => item !== null);
}

function pct(frac: number): string {
  return `${Math.round(clamp(frac, 0, 1) * 100)}%`;
}

function days(n: number): string {
  return `${Math.max(0, Math.round(n)).toLocaleString("en-US")}d`;
}

/** A value short enough for the inside of a ring: 18,926d becomes 18.9k. */
function compact(value: string): string {
  if (value.length <= 4) return value;
  const n = Number(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : value;
}

/**
 * The label of one ring or meter. `value` already describes what the ring shows (time left or time used);
 * the word says which, when there is room for it. With numbers inside the rings the label names the ring.
 */
function labels(ctx: RingContext, value: string, caption: string, meter = false): { label: string; center: string } {
  const word = ctx.rings.show === "used" ? "used" : "left";
  if (ctx.rings.icon === "number" && !meter) return { label: ctx.label === "icon" ? "" : caption, center: compact(value) };
  if (ctx.label === "icon") return { label: "", center: "" };
  return { label: value.length <= 4 || meter ? `${value} ${word}` : value, center: "" };
}

function ring(id: WidgetId, icon: RingKind, ctx: RingContext, left: number, daysLeft: number, daysUsed: number, caption: string, weekDay: number): IslandItem {
  const used = ctx.rings.show === "used";
  const mode = ctx.label === "days" || (ctx.label !== "pct" && icon !== "life") ? "days" : "pct";
  const value = mode === "days" ? days(used ? daysUsed : daysLeft) : pct(used ? 1 - left : left);
  return { id, kind: "ring", icon, color: ringColor(ctx.rings, icon, left, ctx.accent), ...ringArc(ctx.rings, left), left, weekDay, ...labels(ctx, value, caption) };
}

function goalItem(id: WidgetId, ctx: RingContext, today: string): IslandItem | null {
  const goal = ctx.goals[goalIndex(id)];
  if (!goal) return null;
  const state = goalState(goal, today);
  if (state.phase === "unset" || state.phase === "hidden") return null;
  const left = goalLeft(state);
  // The bar is narrow: the first word of the name, cut to fit.
  const word = (goal.label || "Goal").split(/\s+/)[0].toUpperCase();
  const caption = word.length > 7 ? `${word.slice(0, 6)}…` : word;
  const color = goal.color || ringColor(ctx.rings, "goal", left, ctx.accent);
  const base = { id, kind: "ring" as const, icon: "goal" as const, color, ...(left === null ? { from: 0, to: 1 } : ringArc(ctx.rings, left)), left: left ?? 1, weekDay: 0 };
  const plain = (text: string) => ({ ...base, label: ctx.label === "icon" ? "" : ctx.rings.icon === "number" ? caption : text, center: ctx.rings.icon === "number" ? compact(text.replace(/^in /, "")) : "" });
  if (state.phase === "before") return plain(`in ${days(state.startsIn)}`);
  if (state.phase === "done") return plain("done");
  if (state.phase === "since") return plain(days(state.since));
  if (state.total === null) return plain(days(state.left));
  const used = ctx.rings.show === "used";
  const value = ctx.label === "pct" ? pct(used ? 1 - (left ?? 1) : (left ?? 1)) : days(used ? state.total - state.left : state.left);
  return { ...base, ...labels(ctx, value, caption) };
}

export function islandItem(id: WidgetId, stats: LifeStats, ctx: RingContext): IslandItem | null {
  const total = Math.max(1, stats.totalDaysInLife);
  const yearLen = Math.max(1, stats.daysInCurrentYear);
  const lifeLeft = clamp(1 - stats.daysLived / total, 0, 1);
  const yearLeft = clamp(stats.daysLeftThisYear / yearLen, 0, 1);
  const used = ctx.rings.show === "used";
  switch (id) {
    case "daysLife":
      return ring(id, "life", ctx, lifeLeft, stats.daysLeft, stats.daysLived, "LIFE", 0);
    case "daysYear":
      return ring(id, "year", ctx, yearLeft, stats.daysLeftThisYear, yearLen - stats.daysLeftThisYear, String(dateParts(stats.today).year), 0);
    case "daysWeek":
      return ring(id, "week", ctx, clamp(stats.daysLeftThisWeek / 7, 0, 1), stats.daysLeftThisWeek, 7 - stats.daysLeftThisWeek, "WEEK", stats.weekDayIndex);
    case "gridLife": {
      const life = Math.max(1, stats.life);
      const segments = Math.max(1, Math.ceil(life / 10));
      const filled = clamp(stats.age / 10, 0, segments);
      const left = clamp(1 - stats.age / life, 0, 1);
      const value = ctx.label === "days" ? `${Math.max(0, Math.round(used ? stats.age : life - stats.age))}y` : pct(used ? 1 - left : left);
      return { id, kind: "meter", color: ringColor(ctx.rings, "life", left, ctx.accent), segments, filled, label: labels(ctx, value, "", true).label };
    }
    case "gridYear": {
      const value = ctx.label === "pct" ? pct(used ? 1 - yearLeft : yearLeft) : days(used ? yearLen - stats.daysLeftThisYear : stats.daysLeftThisYear);
      return { id, kind: "meter", color: ringColor(ctx.rings, "year", yearLeft, ctx.accent), segments: 12, filled: (1 - yearLeft) * 12, label: labels(ctx, value, "", true).label };
    }
    case "countdown":
    case "goal2":
    case "goal3":
      return goalItem(id, ctx, stats.today);
    default:
      return null;
  }
}

export type Box = { x: number; y: number; w: number; h: number };

export type IslandMetrics = {
  /** Thickness of the bar, from the screen edge inwards. */
  depth: number;
  /** Length of each item along the bar. */
  itemLength: (item: IslandItem) => number;
  ring: number;
  font: number;
  pad: number;
  flare: number;
};

export function islandMetrics(width: number, edge: IslandBar["edge"]): IslandMetrics {
  const base = Math.round(width * 0.155);
  const depth = edge === "bottom" ? Math.round(base * 1.3) : base;
  const step = Math.round(base * 1.22);
  return {
    depth,
    itemLength: (item) => (item.kind === "meter" ? step * 2 : step),
    ring: Math.round(base * 0.62),
    font: Math.round(base * 0.19),
    pad: Math.round(base * 0.14),
    flare: Math.round(base * 0.34),
  };
}

export type EdgeBarLayout = {
  edge: "right" | "left" | "bottom";
  /** The bar body: a rectangle flush with the screen edge, rounded on its inner corners. */
  body: Box;
  /** Body plus the two concave flares along the edge; the SVG shape is drawn in this box. */
  shape: Box;
  /** SVG path of body + flares, in `shape`-local coordinates. */
  path: string;
  metrics: IslandMetrics;
};

/** Where an edge bar sits for these items. Side bars stay below the clock (top 20%) and inside the screen. */
export function edgeBarLayout(
  edge: "right" | "left" | "bottom",
  pos: number,
  width: number,
  height: number,
  items: IslandItem[],
): EdgeBarLayout {
  const m = islandMetrics(width, edge);
  const length = items.reduce((sum, item) => sum + m.itemLength(item), 0) + m.pad * 2;
  const side = edge !== "bottom";
  const edgeLen = side ? height : width;
  const min = side ? height * 0.2 + m.flare : m.flare + width * 0.04;
  const max = edgeLen - m.flare - (side ? height * 0.03 : width * 0.04);
  const start = clamp((pos / 100) * edgeLen - length / 2, min, Math.max(min, max - length));
  const body: Box =
    edge === "right"
      ? { x: width - m.depth, y: start, w: m.depth, h: length }
      : edge === "left"
        ? { x: 0, y: start, w: m.depth, h: length }
        : { x: start, y: height - m.depth, w: length, h: m.depth };
  const shape: Box = side
    ? { x: body.x, y: body.y - m.flare, w: body.w, h: body.h + m.flare * 2 }
    : { x: body.x - m.flare, y: body.y, w: body.w + m.flare * 2, h: body.h };
  return { edge, body, shape, path: edgeBarPath(edge, length, m.depth, m.flare), metrics: m };
}

/**
 * Body + concave flares, local to the shape box. `a` runs along the screen edge, `d` from the edge inwards.
 * The flares sit at a in [0, flare] and [flare + length, length + 2 * flare].
 */
export function edgeBarPath(edge: "right" | "left" | "bottom", length: number, depth: number, flare: number): string {
  const r = depth / 2;
  const k = 0.5523;
  const a0 = flare;
  const a1 = flare + length;
  const map = (a: number, d: number): [number, number] =>
    edge === "right" ? [depth - d, a] : edge === "left" ? [d, a] : [a, depth - d];
  const p = (a: number, d: number) => map(a, d).map((n) => Number(n.toFixed(2))).join(" ");
  return [
    `M ${p(a0 - flare, 0)}`,
    `Q ${p(a0, 0)} ${p(a0, flare)}`,
    `L ${p(a0, depth - r)}`,
    `C ${p(a0, depth - r + r * k)} ${p(a0 + r - r * k, depth)} ${p(a0 + r, depth)}`,
    `L ${p(a1 - r, depth)}`,
    `C ${p(a1 - r + r * k, depth)} ${p(a1, depth - r + r * k)} ${p(a1, depth - r)}`,
    `L ${p(a1, flare)}`,
    `Q ${p(a1, 0)} ${p(a1 + flare, 0)}`,
    "Z",
  ].join(" ");
}

/** SVG arc from 12 o'clock, clockwise, for `frac` of a circle. Empty below 0.5%; a full circle is drawn by the caller. */
export function arcPath(cx: number, cy: number, r: number, frac: number): string {
  const f = clamp(frac, 0, 0.9999);
  if (f < 0.005) return "";
  const angle = f * Math.PI * 2;
  const x = cx + r * Math.sin(angle);
  const y = cy - r * Math.cos(angle);
  return `M ${cx} ${cy - r} A ${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${Number(x.toFixed(2))} ${Number(y.toFixed(2))}`;
}

/** SVG arc between two fractions of a turn, clockwise from 12 o'clock. Empty when shorter than 0.5%; a full circle is drawn by the caller. */
export function arcBetween(cx: number, cy: number, r: number, from: number, to: number): string {
  const a = clamp(from, 0, 1);
  const b = clamp(to, 0, 1);
  const sweep = Math.min(b - a, 0.9999);
  if (sweep < 0.005) return "";
  const point = (f: number) => `${Number((cx + r * Math.sin(f * Math.PI * 2)).toFixed(2))} ${Number((cy - r * Math.cos(f * Math.PI * 2)).toFixed(2))}`;
  return `M ${point(a)} A ${r} ${r} 0 ${sweep > 0.5 ? 1 : 0} 1 ${point(a + sweep)}`;
}

/** Centre of the top pill along the width, kept far enough in that the pill stays on screen. */
export function topPillCenter(pos: number): number {
  return clamp(pos, 25, 75);
}

/** Bar position from a pointer, in % along the bar's edge. */
export function posFromPointer(edge: IslandBar["edge"], xPct: number, yPct: number): number {
  return clamp(edge === "left" || edge === "right" ? yPct : xPct, 0, 100);
}
