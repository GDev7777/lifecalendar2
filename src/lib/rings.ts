// Pure rules for rings and goals, shared by the island bar, the pieces and the editor.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).
import { clamp, type Goal, type GoalUnit, type RingKind, type RingSettings } from "./config.ts";
import { MONTHS, dateParts, daysBetween } from "./time.ts";

/** The fixed colours rings had before they followed the time left; the fallback for "My colours". */
export const CLASSIC_RING_COLORS: Record<RingKind, string> = { life: "#f97316", year: "#4ade80", week: "#facc15", goal: "#60a5fa" };

/** Ring colour by the share of time left: plenty, getting on, running low, last stretch. */
export const LEFT_COLORS = { plenty: "#34d399", half: "#facc15", low: "#fb923c", last: "#f87171" } as const;

export function colorForLeft(left: number): string {
  if (left > 0.5) return LEFT_COLORS.plenty;
  if (left > 0.25) return LEFT_COLORS.half;
  if (left > 0.1) return LEFT_COLORS.low;
  return LEFT_COLORS.last;
}

/** `left` is the share of time left (0..1), or null when there is no total to measure against. */
export function ringColor(rings: RingSettings, kind: RingKind, left: number | null, accent: string): string {
  if (rings.color === "accent") return accent;
  if (rings.color === "custom") return rings.colors[kind] || CLASSIC_RING_COLORS[kind];
  return left === null ? accent : colorForLeft(left);
}

/**
 * The arc a ring draws, as fractions of a turn clockwise from 12 o'clock.
 * Time left ends at the top and shrinks from its start; time used starts at the top and grows.
 */
export function ringArc(rings: RingSettings, left: number): { from: number; to: number } {
  const l = clamp(left, 0, 1);
  return rings.show === "used" ? { from: 0, to: 1 - l } : { from: 1 - l, to: 1 };
}

export type GoalState =
  | { phase: "unset" }
  /** Finished more than a week ago: the piece no longer draws. */
  | { phase: "hidden" }
  | { phase: "before"; startsIn: number }
  | { phase: "running"; left: number; total: number | null; day: number | null; leftFrac: number | null }
  | { phase: "done"; since: number }
  /** A countdown with no start date counts up after its date. */
  | { phase: "since"; since: number };

/** Days a finished goal keeps showing "Done". */
export const GOAL_DONE_DAYS = 7;

export function goalState(goal: Goal, today: string): GoalState {
  if (!goal.date) return { phase: "unset" };
  const left = daysBetween(today, goal.date);
  if (!Number.isFinite(left)) return { phase: "unset" };
  const total = goal.start ? daysBetween(goal.start, goal.date) : null;
  if (left < 0) {
    if (total === null) return { phase: "since", since: -left };
    return -left > GOAL_DONE_DAYS ? { phase: "hidden" } : { phase: "done", since: -left };
  }
  if (goal.start && today < goal.start) return { phase: "before", startsIn: daysBetween(today, goal.start) };
  return {
    phase: "running",
    left,
    total,
    day: total === null ? null : Math.min(total, total - left + 1),
    leftFrac: total === null ? null : clamp(left / Math.max(1, total), 0, 1),
  };
}

/** "30 Jan" */
export function shortDate(date: string): string {
  const { month, day } = dateParts(date);
  return `${day} ${MONTHS[month].slice(0, 3)}`;
}

/** A day count as a number and its word: 50 + "days", or "7w 1d" + "" when counting in weeks. */
export function span(n: number, unit: GoalUnit): { n: string; word: string } {
  const days = Math.max(0, Math.round(n));
  if (unit === "weeks" && days >= 7) {
    const rest = days % 7;
    return { n: `${Math.floor(days / 7)}w${rest ? ` ${rest}d` : ""}`, word: "" };
  }
  return { n: days.toLocaleString("en-US"), word: days === 1 ? "day" : "days" };
}

export type GoalText = {
  name: string;
  /** The big figure. */
  big: string;
  /** What the figure counts: "days left". */
  small: string;
  /** Everything in one phrase: "50 days left". */
  line: string;
  /** "Day 41 of 90", or "". */
  progress: string;
};

export function goalText(goal: Goal, state: GoalState): GoalText {
  const name = goal.label || "Your goal";
  const join = (s: { n: string; word: string }, tail: string) => `${s.n}${s.word ? ` ${s.word}` : ""} ${tail}`;
  switch (state.phase) {
    case "unset":
    case "hidden":
      return { name, big: "–", small: "set an end date", line: "Set an end date", progress: "" };
    case "before": {
      const s = span(state.startsIn, goal.unit);
      return { name, big: s.n, small: `${s.word ? `${s.word} ` : ""}until the start`, line: `Starts in ${s.n}${s.word ? ` ${s.word}` : ""}`, progress: "" };
    }
    case "running": {
      const progress = state.total === null || state.day === null ? "" : `Day ${state.day} of ${state.total}`;
      if (state.left === 0) return { name, big: "Today", small: "is the day", line: "Today", progress };
      const s = span(state.left, goal.unit);
      return { name, big: s.n, small: `${s.word ? `${s.word} ` : ""}left`, line: join(s, "left"), progress };
    }
    case "done":
      return { name, big: "Done", small: `reached ${shortDate(goal.date)}`, line: `Done · ${shortDate(goal.date)}`, progress: "" };
    case "since": {
      const s = span(state.since, goal.unit);
      return { name, big: s.n, small: `${s.word ? `${s.word} ` : ""}since`, line: join(s, "since"), progress: "" };
    }
  }
}

/** Share of time left for a goal's ring or bar; null when it cannot be measured (no start date). */
export function goalLeft(state: GoalState): number | null {
  if (state.phase === "before") return 1;
  if (state.phase === "done") return 0;
  if (state.phase === "running") return state.leftFrac;
  return null;
}
