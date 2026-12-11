// Starting layouts. Each stacks its pieces evenly inside the free band, so it adapts to where the widget row is.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).
import { DEFAULT_ISLAND, freeBand, placed, type IslandBar, type LockWidgetRow, type PlacedWidget, type WidgetId } from "./config.ts";

export const TEMPLATE_IDS = ["dashboard", "minimal", "week", "island"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const TEMPLATE_LABELS: Record<TemplateId, string> = { dashboard: "Dashboard", minimal: "Minimal", week: "Week", island: "Island" };

/** A piece and roughly how tall it is, in % of the screen height at size 1. */
type Slot = { id: WidgetId; variant: string; height: number; patch?: Partial<PlacedWidget> };

const STACKS: Record<TemplateId, Slot[]> = {
  dashboard: [
    { id: "daysLife", variant: "hero", height: 9.5 },
    { id: "gridLife", variant: "squares", height: 11.3 },
    { id: "gridYear", variant: "graph", height: 5.4 },
    { id: "quote", variant: "classic", height: 8 },
  ],
  minimal: [
    { id: "daysLife", variant: "hero", height: 9.5 },
    { id: "daysYear", variant: "bar", height: 3.6 },
    { id: "quote", variant: "classic", height: 8 },
  ],
  week: [
    { id: "today", variant: "big", height: 8, patch: { align: "left", x: 7 } },
    { id: "daysWeek", variant: "pills", height: 6 },
    { id: "daysYear", variant: "bar", height: 3.6 },
    { id: "countdown", variant: "card", height: 8 },
  ],
  island: [
    { id: "today", variant: "big", height: 8, patch: { align: "left", x: 7 } },
    { id: "text", variant: "headline", height: 5, patch: { align: "left", x: 7 } },
    { id: "quote", variant: "card", height: 9, patch: { align: "left", x: 7, size: 0.9 } },
  ],
};

export function templateLayout(id: TemplateId, widgets: LockWidgetRow): { widgets: PlacedWidget[]; island: IslandBar } {
  const band = freeBand(widgets);
  const stack = STACKS[id];
  const used = stack.reduce((sum, slot) => sum + slot.height, 0);
  // Never spread pieces further apart than 6% of the screen: a short stack stays together near the top.
  const gap = Math.max(1, Math.min(6, (band.bottom - band.top - used) / (stack.length + 1)));
  let y = band.top + Math.min(gap, 3);
  const pieces = stack.map((slot, i) => {
    const piece = placed(slot.id, { variant: slot.variant, y: Math.round(y * 10) / 10, z: i + 1, ...slot.patch });
    y += slot.height + gap;
    return piece;
  });
  const island: IslandBar =
    id === "island"
      ? { ...DEFAULT_ISLAND, on: true, edge: "right", pos: Math.round((band.top + band.bottom) * 5) / 10, items: ["daysLife", "daysYear", "daysWeek"], quote: false }
      : { ...DEFAULT_ISLAND, items: [], quote: false };
  return { widgets: pieces, island };
}
