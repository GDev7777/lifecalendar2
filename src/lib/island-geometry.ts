// Pure layout maths for the island bar, shared by the PNG renderer and the editor preview.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).
import { clamp, ISLAND_VARIANT, WIDGET_IDS, type IslandBar, type IslandLabel, type PlacedWidget, type WidgetId } from "./config.ts";
import type { LifeStats } from "./time.ts";

export const ISLAND_COLORS = { life: "#f97316", year: "#4ade80", week: "#facc15" } as const;

export type IslandItem =
  | { id: WidgetId; kind: "ring"; icon: "life" | "year" | "week"; color: string; frac: number; label: string }
  | { id: WidgetId; kind: "meter"; color: string; segments: number; filled: number; label: string };

/** Pieces that sit in the bar itself, in catalog order. The quote is a separate pill (see `islandHasQuote`). */
export function islandWidgets(widgets: PlacedWidget[]): PlacedWidget[] {
  return WIDGET_IDS.flatMap((id) => widgets.filter((w) => w.id === id && w.id !== "quote" && w.variant === ISLAND_VARIANT));
}

export function islandHasQuote(widgets: PlacedWidget[]): boolean {
  return widgets.some((w) => w.id === "quote" && w.variant === ISLAND_VARIANT);
}

function pct(frac: number): string {
  return `${Math.round(clamp(frac, 0, 1) * 100)}%`;
}

function days(n: number): string {
  return `${Math.max(0, Math.round(n)).toLocaleString("en-US")}d`;
}

export function islandItem(id: WidgetId, stats: LifeStats, label: IslandLabel): IslandItem | null {
  const text = (used: string, left: string) => (label === "pct" ? used : label === "days" ? left : "");
  const total = Math.max(1, stats.totalDaysInLife);
  const yearLen = Math.max(1, stats.daysInCurrentYear);
  switch (id) {
    case "daysLife": {
      const frac = clamp(stats.daysLived / total, 0, 1);
      return { id, kind: "ring", icon: "life", color: ISLAND_COLORS.life, frac, label: text(pct(frac), days(stats.daysLeft)) };
    }
    case "daysYear": {
      const frac = clamp(1 - stats.daysLeftThisYear / yearLen, 0, 1);
      return { id, kind: "ring", icon: "year", color: ISLAND_COLORS.year, frac, label: text(pct(frac), days(stats.daysLeftThisYear)) };
    }
    case "daysWeek": {
      const frac = clamp(1 - stats.daysLeftThisWeek / 7, 0, 1);
      return { id, kind: "ring", icon: "week", color: ISLAND_COLORS.week, frac, label: text(pct(frac), days(stats.daysLeftThisWeek)) };
    }
    case "gridLife": {
      const life = Math.max(1, stats.life);
      const segments = Math.max(1, Math.ceil(life / 10));
      const filled = clamp(stats.age / 10, 0, segments);
      return { id, kind: "meter", color: ISLAND_COLORS.life, segments, filled, label: text(pct(stats.age / life), `${Math.max(0, Math.round(life - stats.age))}y`) };
    }
    case "gridYear": {
      const frac = clamp(1 - stats.daysLeftThisYear / yearLen, 0, 1);
      return { id, kind: "meter", color: ISLAND_COLORS.year, segments: 12, filled: frac * 12, label: text(pct(frac), days(stats.daysLeftThisYear)) };
    }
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

/** Centre of the top pill along the width, kept far enough in that the pill stays on screen. */
export function topPillCenter(pos: number): number {
  return clamp(pos, 25, 75);
}

/** Bar position from a pointer, in % along the bar's edge. */
export function posFromPointer(edge: IslandBar["edge"], xPct: number, yPct: number): number {
  return clamp(edge === "left" || edge === "right" ? yPct : xPct, 0, 100);
}
