import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG, DEFAULT_ISLAND, ISLAND_VARIANT, WIDGET_CATALOG, isValidVariant, normalizeConfig, type PlacedWidget } from "./config.ts";
import {
  arcPath,
  edgeBarLayout,
  edgeBarPath,
  islandHasQuote,
  islandItem,
  islandWidgets,
  posFromPointer,
  topPillCenter,
} from "./island-geometry.ts";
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
};

const w = (id: PlacedWidget["id"], variant: string): PlacedWidget => ({ id, variant, x: 10, y: 10, z: 1 });

describe("island config", () => {
  it("gives every catalog item an Island variant", () => {
    for (const item of WIDGET_CATALOG) assert.ok(isValidVariant(item.id, ISLAND_VARIANT), item.id);
  });

  it("fills in the island bar for old configs", () => {
    assert.deepEqual(normalizeConfig({}).island, DEFAULT_ISLAND);
    assert.notEqual(normalizeConfig({}).island, DEFAULT_CONFIG.island);
  });

  it("repairs bad island values", () => {
    const raw = { island: { on: 0, edge: "middle", pos: 140, label: "x", style: "neon", noise: -1 } };
    assert.deepEqual(normalizeConfig(raw as never).island, {
      on: false,
      edge: DEFAULT_ISLAND.edge,
      pos: 100,
      label: DEFAULT_ISLAND.label,
      style: DEFAULT_ISLAND.style,
      noise: 0,
    });
  });

  it("keeps valid island values", () => {
    const island = { on: true, edge: "bottom", pos: 30, label: "days", style: "glass", noise: 0.5 } as const;
    assert.deepEqual(normalizeConfig({ island }).island, island);
  });

  it("keeps the island variant on widgets", () => {
    const c = normalizeConfig({ widgets: [w("daysLife", ISLAND_VARIANT)] });
    assert.equal(c.widgets[0].variant, ISLAND_VARIANT);
  });
});

describe("island items", () => {
  it("lists island pieces in catalog order, without the quote", () => {
    const widgets = [w("daysWeek", ISLAND_VARIANT), w("quote", ISLAND_VARIANT), w("daysLife", ISLAND_VARIANT), w("daysYear", "big")];
    assert.deepEqual(islandWidgets(widgets).map((x) => x.id), ["daysLife", "daysWeek"]);
    assert.equal(islandHasQuote(widgets), true);
    assert.equal(islandHasQuote([w("quote", "card")]), false);
  });

  it("labels rings with % used, days left or nothing", () => {
    assert.equal(islandItem("daysLife", STATS, "pct")?.label, "40%");
    assert.equal(islandItem("daysLife", STATS, "days")?.label, "17,532d");
    assert.equal(islandItem("daysYear", STATS, "days")?.label, "21d");
    assert.equal(islandItem("daysWeek", STATS, "pct")?.label, "43%");
    assert.equal(islandItem("daysWeek", STATS, "icon")?.label, "");
  });

  it("makes meters for the grids", () => {
    const life = islandItem("gridLife", STATS, "days");
    assert.equal(life?.kind, "meter");
    assert.ok(life?.kind === "meter" && life.segments === 8 && life.filled === 3.2);
    assert.equal(life?.label, "48y");
    const year = islandItem("gridYear", STATS, "pct");
    assert.ok(year?.kind === "meter" && year.segments === 12);
  });

  it("has no bar item for the quote", () => {
    assert.equal(islandItem("quote", STATS, "pct"), null);
  });
});

describe("island geometry", () => {
  const items = (["daysLife", "daysYear", "daysWeek"] as const).map((id) => islandItem(id, STATS, "pct")!);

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
