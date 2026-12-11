import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG, DEFAULT_ISLAND, DEFAULT_RINGS, normalizeConfig } from "./config.ts";
import { arcBetween, arcPath, edgeBarLayout, edgeBarPath, islandItem, islandItems, posFromPointer, topPillCenter, type RingContext } from "./island-geometry.ts";
import { CLASSIC_RING_COLORS, LEFT_COLORS } from "./rings.ts";
import type { LifeStats } from "./time.ts";

const STATS: LifeStats = {
  age: 32,
  life: 80,
  daysLived: 11688,
  daysLeft: 17532,
  totalDaysInLife: 29220,
  daysInCurrentYear: 365,
  currentOngoingDayIndex: 344,
  daysLeftThisYear: 21,
  daysLeftThisWeek: 4,
  weekDayIndex: 3,
  today: "2026-12-11",
};

describe("island config", () => {
  it("fills in the island bar for old configs", () => {
    assert.deepEqual(normalizeConfig({}).island, DEFAULT_ISLAND);
    assert.notEqual(normalizeConfig({}).island, DEFAULT_CONFIG.island);
  });

  it("repairs bad island values", () => {
    const raw = { island: { on: 0, edge: "middle", pos: 140, label: "x", style: "neon", noise: -1, items: ["quote", "daysWeek", 7], quote: 1 } };
    assert.deepEqual(normalizeConfig(raw as never).island, {
      on: false,
      edge: DEFAULT_ISLAND.edge,
      pos: 100,
      label: DEFAULT_ISLAND.label,
      style: DEFAULT_ISLAND.style,
      noise: 0,
      items: ["daysWeek"],
      quote: true,
    });
  });

  it("keeps items in catalog order", () => {
    const c = normalizeConfig({ island: { ...DEFAULT_ISLAND, items: ["daysWeek", "daysLife"] } });
    assert.deepEqual(c.island.items, ["daysLife", "daysWeek"]);
  });

  it("moves pieces that used the old island design into the bar", () => {
    const widgets = [
      { id: "daysLife", variant: "island", x: 1, y: 1, z: 1 },
      { id: "quote", variant: "island", x: 1, y: 1, z: 2 },
      { id: "daysYear", variant: "big", x: 1, y: 1, z: 3 },
    ];
    const c = normalizeConfig({ widgets } as never);
    assert.deepEqual(c.island.items, ["daysLife"]);
    assert.equal(c.island.quote, true);
    assert.deepEqual(c.widgets.map((w) => `${w.id}:${w.variant}`), ["daysYear:count"]);
  });
});

const CTX = (label: RingContext["label"], rings: Partial<typeof DEFAULT_RINGS> = {}): RingContext => ({ label, rings: { ...DEFAULT_RINGS, ...rings }, goals: DEFAULT_CONFIG.goals, accent: "#ff8a3d" });
const ring = (id: Parameters<typeof islandItem>[0], ctx: RingContext) => {
  const item = islandItem(id, STATS, ctx);
  assert.ok(item?.kind === "ring");
  return item;
};

describe("island items", () => {
  it("builds the bar's items from its own list", () => {
    const items = islandItems({ ...DEFAULT_CONFIG, island: { ...DEFAULT_ISLAND, items: ["daysLife", "gridYear"] } }, STATS, "#ff8a3d");
    assert.deepEqual(items.map((i) => `${i.id}:${i.kind}`), ["daysLife:ring", "gridYear:meter"]);
  });

  it("labels rings with what is left", () => {
    assert.equal(ring("daysLife", CTX("pct")).label, "60% left");
    assert.equal(ring("daysLife", CTX("days")).label, "17,532d");
    assert.equal(ring("daysYear", CTX("days")).label, "21d left");
    assert.equal(ring("daysWeek", CTX("pct")).label, "57% left");
    assert.equal(ring("daysWeek", CTX("icon")).label, "");
  });

  it("auto labels: percent for life, days for the year and week", () => {
    assert.equal(ring("daysLife", CTX("auto")).label, "60% left");
    assert.equal(ring("daysYear", CTX("auto")).label, "21d left");
    assert.equal(ring("daysWeek", CTX("auto")).label, "4d left");
  });

  it("switches ring and label to time used together", () => {
    const life = ring("daysLife", CTX("pct", { show: "used" }));
    assert.equal(life.label, "40% used");
    assert.deepEqual([life.from, Number(life.to.toFixed(2))], [0, 0.4]);
    const left = ring("daysLife", CTX("pct"));
    assert.deepEqual([Number(left.from.toFixed(2)), left.to], [0.4, 1]);
  });

  it("colours rings by the time left", () => {
    assert.equal(ring("daysLife", CTX("pct")).color, LEFT_COLORS.plenty);
    // 21 of 365 days left is under 10%
    assert.equal(ring("daysYear", CTX("pct")).color, LEFT_COLORS.last);
    assert.equal(ring("daysWeek", CTX("pct")).color, LEFT_COLORS.plenty);
    assert.equal(ring("daysYear", CTX("pct", { color: "accent" })).color, "#ff8a3d");
    assert.equal(ring("daysYear", CTX("pct", { color: "custom" })).color, CLASSIC_RING_COLORS.year);
    assert.equal(ring("daysYear", CTX("pct", { color: "custom", colors: { ...DEFAULT_RINGS.colors, year: "#123456" } })).color, "#123456");
  });

  it("puts the number inside the ring and names the ring", () => {
    const year = ring("daysYear", CTX("auto", { icon: "number" }));
    assert.deepEqual([year.center, year.label], ["21d", "2026"]);
    const life = ring("daysLife", CTX("days", { icon: "number" }));
    assert.deepEqual([life.center, life.label], ["17.5k", "LIFE"]);
    assert.equal(ring("daysLife", CTX("auto")).center, "");
  });

  it("makes meters for the grids", () => {
    const life = islandItem("gridLife", STATS, CTX("days"));
    assert.ok(life?.kind === "meter" && life.segments === 8 && life.filled === 3.2);
    assert.equal(life?.label, "48y left");
    const year = islandItem("gridYear", STATS, CTX("pct"));
    assert.ok(year?.kind === "meter" && year.segments === 12);
  });

  it("has no bar item for the quote, or for a goal with no date", () => {
    assert.equal(islandItem("quote", STATS, CTX("pct")), null);
    assert.equal(islandItem("countdown", STATS, CTX("pct")), null);
  });

  it("shows a goal as a ring", () => {
    const goals = [{ label: "IELTS exam", start: "2026-11-01", date: "2027-01-30", unit: "days" as const, color: "" }];
    const item = islandItem("countdown", STATS, { ...CTX("auto"), goals });
    assert.ok(item?.kind === "ring" && item.icon === "goal");
    assert.equal(item.label, "50d left");
    assert.equal(item.color, LEFT_COLORS.plenty);
    assert.equal(islandItem("countdown", STATS, { ...CTX("auto"), goals: [{ ...goals[0], color: "#abcdef" }] })?.color, "#abcdef");
    // ended more than a week ago: gone
    assert.equal(islandItem("countdown", STATS, { ...CTX("auto"), goals: [{ ...goals[0], start: "2026-01-01", date: "2026-11-30" }] }), null);
  });
});

describe("island geometry", () => {
  const items = (["daysLife", "daysYear", "daysWeek"] as const).map((id) => islandItem(id, STATS, CTX("pct"))!);

  it("puts a right bar flush with the right edge", () => {
    const l = edgeBarLayout("right", 50, 1170, 2532, items);
    assert.equal(l.body.x + l.body.w, 1170);
    assert.equal(l.shape.h, l.body.h + l.metrics.flare * 2);
  });

  it("keeps side bars below the clock and on screen", () => {
    const top = edgeBarLayout("left", 0, 1170, 2532, items);
    assert.ok(top.body.y >= 2532 * 0.2);
    const bottom = edgeBarLayout("left", 100, 1170, 2532, items);
    assert.ok(bottom.shape.y + bottom.shape.h <= 2532);
  });

  it("puts a bottom bar flush with the bottom edge", () => {
    const l = edgeBarLayout("bottom", 50, 1170, 2532, items);
    assert.equal(l.body.y + l.body.h, 2532);
    assert.ok(l.shape.x >= 0 && l.shape.x + l.shape.w <= 1170);
  });

  it("draws a closed path that starts on the screen edge", () => {
    const d = edgeBarPath("right", 300, 180, 60);
    assert.match(d, /^M 180 0 /);
    assert.match(d, /Z$/);
  });

  it("draws arcs clockwise from the top", () => {
    assert.equal(arcPath(50, 50, 40, 0), "");
    assert.equal(arcPath(50, 50, 40, 0.25), "M 50 10 A 40 40 0 0 1 90 50");
    assert.match(arcPath(50, 50, 40, 0.75), / 0 1 1 /);
  });

  it("clamps the top pill and maps pointers to the edge", () => {
    assert.equal(topPillCenter(0), 25);
    assert.equal(topPillCenter(90), 75);
    assert.equal(posFromPointer("right", 10, 70), 70);
    assert.equal(posFromPointer("bottom", 30, 70), 30);
  });
});

describe("arcBetween", () => {
  it("draws nothing for an empty arc and a short path for a real one", () => {
    assert.equal(arcBetween(50, 50, 40, 0.5, 0.5), "");
    assert.equal(arcBetween(50, 50, 40, 0, 0.25), "M 50 10 A 40 40 0 0 1 90 50");
    assert.ok(arcBetween(50, 50, 40, 0.2, 1).includes(" 0 1 1 "));
  });
});
