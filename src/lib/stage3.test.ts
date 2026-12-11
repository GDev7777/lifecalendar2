import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG, DEFAULT_QUOTE_STYLE, DEFAULT_RINGS, EMPTY_GOAL, decodeConfig, encodeConfig, normalizeConfig, type Goal } from "./config.ts";
import { parseInstruction, toInstruction } from "./instruction.ts";
import { emphasisRuns, emphasisWords, plainQuote } from "./quotes.ts";
import { colorForLeft, goalLeft, goalState, goalText, LEFT_COLORS, ringArc, span } from "./rings.ts";

const GOAL: Goal = { label: "IELTS exam", start: "2026-11-01", date: "2027-01-30", unit: "days", color: "" };

describe("ring rules", () => {
  it("colours by the share of time left", () => {
    assert.equal(colorForLeft(0.65), LEFT_COLORS.plenty);
    assert.equal(colorForLeft(0.5), LEFT_COLORS.half);
    assert.equal(colorForLeft(0.2), LEFT_COLORS.low);
    assert.equal(colorForLeft(20 / 365), LEFT_COLORS.last);
  });

  it("draws time left ending at the top and time used starting there", () => {
    assert.deepEqual(ringArc(DEFAULT_RINGS, 0.25), { from: 0.75, to: 1 });
    assert.deepEqual(ringArc({ ...DEFAULT_RINGS, show: "used" }, 0.25), { from: 0, to: 0.75 });
  });
});

describe("goals", () => {
  it("counts days left and the day number", () => {
    const s = goalState(GOAL, "2026-12-11");
    assert.deepEqual(s, { phase: "running", left: 50, total: 90, day: 41, leftFrac: 50 / 90 });
    const t = goalText(GOAL, s);
    assert.deepEqual([t.big, t.small, t.line, t.progress], ["50", "days left", "50 days left", "Day 41 of 90"]);
  });

  it("waits before the start, says done for a week, then hides", () => {
    assert.deepEqual(goalState(GOAL, "2026-10-20"), { phase: "before", startsIn: 12 });
    assert.equal(goalText(GOAL, goalState(GOAL, "2026-10-20")).line, "Starts in 12 days");
    assert.equal(goalText(GOAL, goalState(GOAL, "2027-01-30")).big, "Today");
    assert.deepEqual(goalState(GOAL, "2027-02-06"), { phase: "done", since: 7 });
    assert.equal(goalText(GOAL, goalState(GOAL, "2027-02-02")).line, "Done · 30 Jan");
    assert.deepEqual(goalState(GOAL, "2027-02-07"), { phase: "hidden" });
    assert.deepEqual([goalLeft(goalState(GOAL, "2026-10-20")), goalLeft(goalState(GOAL, "2027-02-01"))], [1, 0]);
  });

  it("is a plain countdown without a start date, and counts up afterwards", () => {
    const plain = { ...GOAL, start: "" };
    assert.deepEqual(goalState(plain, "2026-12-11"), { phase: "running", left: 50, total: null, day: null, leftFrac: null });
    assert.equal(goalLeft(goalState(plain, "2026-12-11")), null);
    assert.equal(goalText(plain, goalState(plain, "2027-03-01")).line, "30 days since");
    assert.deepEqual(goalState(EMPTY_GOAL, "2026-12-11"), { phase: "unset" });
  });

  it("counts in weeks when asked", () => {
    assert.deepEqual(span(50, "weeks"), { n: "7w 1d", word: "" });
    assert.deepEqual(span(14, "weeks"), { n: "2w", word: "" });
    assert.deepEqual(span(6, "weeks"), { n: "6", word: "days" });
    assert.deepEqual(span(1, "days"), { n: "1", word: "day" });
    assert.equal(goalText({ ...GOAL, unit: "weeks" }, goalState(GOAL, "2026-12-11")).line, "7w 1d left");
  });

  it("normalizes goals, drops a start that is not before the end, and reads the old countdown", () => {
    const c = normalizeConfig({ goals: [{ label: "A", start: "2027-01-01", date: "2026-12-01", unit: "weeks", color: "#ABCDEF" }, null, { date: "nope" }, { date: "2030-01-01" }] } as never);
    assert.deepEqual(c.goals[0], { label: "A", start: "", date: "2026-12-01", unit: "weeks", color: "#abcdef" });
    assert.deepEqual(c.goals.slice(1), [EMPTY_GOAL, EMPTY_GOAL]);
    assert.equal(normalizeConfig({ countdown: { label: "Trip", date: "2027-05-01" } } as never).goals[0].label, "Trip");
  });
});

describe("quote emphasis", () => {
  it("splits starred runs and leaves a lone star alone", () => {
    assert.deepEqual(emphasisRuns("Do the *hard thing* first."), [
      { text: "Do the ", strong: false },
      { text: "hard thing", strong: true },
      { text: " first.", strong: false },
    ]);
    assert.deepEqual(emphasisRuns("5 * 3"), [{ text: "5 * 3", strong: false }]);
    assert.equal(plainQuote("Do the *hard thing* first."), "Do the hard thing first.");
  });

  it("keeps punctuation attached to a starred word", () => {
    const words = emphasisWords("Be *kind*. Always");
    assert.deepEqual(words.map((w) => w.map((r) => r.text).join("")), ["Be", "kind.", "Always"]);
    assert.deepEqual(words[1], [{ text: "kind", strong: true }, { text: ".", strong: false }]);
  });
});

describe("new settings in configs and instructions", () => {
  it("fills in defaults for old configs and repairs bad values", () => {
    const c = normalizeConfig({});
    assert.deepEqual(c.quoteStyle, DEFAULT_QUOTE_STYLE);
    assert.deepEqual(c.rings, DEFAULT_RINGS);
    const bad = normalizeConfig({ quoteStyle: { weight: "heavy", width: 9999, line: 0, spacing: 99, author: "maybe" }, rings: { show: "x", color: "custom", colors: { life: "red", year: "#00FF00" } } } as never);
    assert.deepEqual([bad.quoteStyle.weight, bad.quoteStyle.width, bad.quoteStyle.line, bad.quoteStyle.spacing, bad.quoteStyle.author], ["regular", 360, 1, 8, "auto"]);
    assert.deepEqual([bad.rings.show, bad.rings.color, bad.rings.colors.life, bad.rings.colors.year], ["left", "custom", "", "#00ff00"]);
  });

  it("survives the wallpaper link", () => {
    const config = normalizeConfig({ ...DEFAULT_CONFIG, birthday: "1994-01-01", goals: [GOAL], rings: { ...DEFAULT_RINGS, show: "used", icon: "number" }, quoteStyle: { ...DEFAULT_QUOTE_STYLE, weight: "bold", upper: true } });
    assert.deepEqual(decodeConfig(encodeConfig(config)), config);
  });

  it("round-trips through the layout instruction", () => {
    const config = normalizeConfig({ ...DEFAULT_CONFIG, goals: [GOAL, { ...GOAL, label: "Marathon", start: "" }], rings: { ...DEFAULT_RINGS, color: "custom", colors: { ...DEFAULT_RINGS.colors, goal: "#112233" } }, quoteStyle: { ...DEFAULT_QUOTE_STYLE, mark: "on", spacing: 2 } });
    const back = parseInstruction(JSON.stringify(toInstruction(config)), DEFAULT_CONFIG);
    assert.ok(back.ok);
    assert.deepEqual(back.config.goals, config.goals);
    assert.deepEqual(back.config.rings, config.rings);
    assert.deepEqual(back.config.quoteStyle, config.quoteStyle);
  });

  it("reads a goal an AI wrote, and the old countdown", () => {
    const r = parseInstruction(JSON.stringify({ version: 2, goals: [{ name: "IELTS exam", start: "2026-11-01", end: "2027-01-30", unit: "weeks" }] }), DEFAULT_CONFIG);
    assert.ok(r.ok);
    assert.deepEqual(r.config.goals[0], { ...GOAL, unit: "weeks" });
    const old = parseInstruction(JSON.stringify({ version: 2, countdown: { label: "Trip", date: "2027-05-01" } }), DEFAULT_CONFIG);
    assert.ok(old.ok && old.config.goals[0].label === "Trip" && old.config.goals[0].date === "2027-05-01");
  });
});

describe("quote line breaks", () => {
  it("keeps the lines the user typed and tidies the rest", async () => {
    const { cleanQuoteText, MAX_QUOTE_LINES } = await import("./config.ts");
    const { quoteLines } = await import("./quotes.ts");
    assert.equal(cleanQuoteText("You can\r\n*Re*st | *Re*set  \n\n\tRefocus\u0007 |", 140), "You can\n*Re*st | *Re*set\nRefocus |");
    assert.equal(cleanQuoteText("a\nb\nc\nd\ne\nf\ng\nh", 140).split("\n").length, MAX_QUOTE_LINES);
    assert.equal(cleanQuoteText("a\nb\nc\nd\ne\nf\ng\nh", 140).split("\n").at(-1), "f g h");
    assert.equal(cleanQuoteText("abc\n", 4), "abc");
    assert.deepEqual(quoteLines("one\n two \n"), ["one", "two"]);
    assert.equal(plainQuote("You can\n*Re*st | *Re*set"), "You can Rest | Reset");
  });

  it("survives saving, the wallpaper link and the layout instruction", () => {
    const quotes = { source: "mine" as const, show: "pin" as const, pin: 0, list: [{ text: "You can\n*Re*st | *Re*set", author: "" }] };
    const config = normalizeConfig({ ...DEFAULT_CONFIG, birthday: "1994-01-01", quotes });
    assert.equal(config.quotes.list[0].text, "You can\n*Re*st | *Re*set");
    assert.equal(decodeConfig(encodeConfig(config))?.quotes.list[0].text, "You can\n*Re*st | *Re*set");
    const back = parseInstruction(JSON.stringify(toInstruction(config)), DEFAULT_CONFIG);
    assert.ok(back.ok && back.config.quotes.list[0].text === "You can\n*Re*st | *Re*set");
  });
});
