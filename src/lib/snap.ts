// Smart guides: where a dragged piece snaps to, and which guide lines to show. Pure maths, in % of the screen.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).

export type Box = { left: number; top: number; width: number; height: number };

export type Guide =
  | { axis: "x"; at: number; label?: string }
  | { axis: "y"; at: number; label?: string }
  /** A measured gap between two pieces, drawn as a short vertical line with the size next to it. */
  | { axis: "gap"; x: number; from: number; to: number; label: string };

export type SnapResult = { dx: number; dy: number; guides: Guide[] };

export type SnapOptions = {
  /** How close, in % of the screen, a piece must come to a guide before it snaps. */
  threshold?: number;
  /** Screen margin, in %. */
  margin?: number;
  /** The free band between the careful areas, in % of the height. */
  band?: { top: number; bottom: number };
};

type Candidate = { delta: number; guide: Guide };

function best(candidates: Candidate[], threshold: number): Candidate | null {
  let pick: Candidate | null = null;
  for (const c of candidates) {
    if (Math.abs(c.delta) <= threshold && (!pick || Math.abs(c.delta) < Math.abs(pick.delta))) pick = c;
  }
  return pick;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Snap `moving` (already at its dragged position) against the screen, the careful areas and the other pieces.
 * Returns how far to nudge it and the guides that explain why.
 */
export function snapBox(moving: Box, others: Box[], options: SnapOptions = {}): SnapResult {
  const threshold = options.threshold ?? 1.2;
  const margin = options.margin ?? 6;
  const right = moving.left + moving.width;
  const centerX = moving.left + moving.width / 2;
  const bottom = moving.top + moving.height;
  const centerY = moving.top + moving.height / 2;

  const xs: Candidate[] = [
    { delta: 50 - centerX, guide: { axis: "x", at: 50, label: "Centre" } },
    { delta: margin - moving.left, guide: { axis: "x", at: margin } },
    { delta: 100 - margin - right, guide: { axis: "x", at: 100 - margin } },
  ];
  const ys: Candidate[] = [];
  if (options.band) {
    ys.push({ delta: options.band.top - moving.top, guide: { axis: "y", at: options.band.top, label: "Careful area" } });
    ys.push({ delta: options.band.bottom - bottom, guide: { axis: "y", at: options.band.bottom, label: "Careful area" } });
  }

  for (const o of others) {
    const oRight = o.left + o.width;
    const oCenterX = o.left + o.width / 2;
    const oBottom = o.top + o.height;
    const oCenterY = o.top + o.height / 2;
    xs.push({ delta: o.left - moving.left, guide: { axis: "x", at: o.left } });
    xs.push({ delta: oRight - right, guide: { axis: "x", at: oRight } });
    xs.push({ delta: oCenterX - centerX, guide: { axis: "x", at: oCenterX } });
    ys.push({ delta: o.top - moving.top, guide: { axis: "y", at: o.top } });
    ys.push({ delta: oBottom - bottom, guide: { axis: "y", at: oBottom } });
    ys.push({ delta: oCenterY - centerY, guide: { axis: "y", at: oCenterY } });
  }

  // Equal gaps: repeat the space between the two pieces just above (or just below) the dragged one.
  const sorted = [...others].sort((a, b) => a.top - b.top);
  for (let i = 0; i + 1 < sorted.length; i++) {
    const upper = sorted[i];
    const lower = sorted[i + 1];
    const gap = lower.top - (upper.top + upper.height);
    if (gap <= 0.3) continue;
    const x = Math.min(96, Math.max(moving.left + moving.width, lower.left + lower.width) + 2);
    const below = lower.top + lower.height + gap;
    ys.push({ delta: below - moving.top, guide: { axis: "gap", x, from: lower.top + lower.height, to: below, label: String(round1(gap)) } });
    const above = upper.top - gap - moving.height;
    ys.push({ delta: above - moving.top, guide: { axis: "gap", x, from: above + moving.height, to: upper.top, label: String(round1(gap)) } });
  }

  const sx = best(xs, threshold);
  const sy = best(ys, threshold);
  return { dx: sx?.delta ?? 0, dy: sy?.delta ?? 0, guides: [sx?.guide, sy?.guide].filter((g): g is Guide => Boolean(g)) };
}

/** Move a box the shortest way out of a forbidden vertical band (the clock, the widget row). */
export function pushIntoBand(box: Box, band: { top: number; bottom: number }): number {
  if (box.height >= band.bottom - band.top) return band.top - box.top;
  if (box.top < band.top) return band.top - box.top;
  if (box.top + box.height > band.bottom) return band.bottom - (box.top + box.height);
  return 0;
}
