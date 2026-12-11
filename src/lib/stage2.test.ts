import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG, MAX_QUOTES, SAFE_AREAS, WIDGET_CATALOG, freeBand, normalizeConfig, placed, type WallpaperConfig } from "./config.ts";
import { buildGuide, buildPrompt } from "./guide.ts";
import { extractJson, parseInstruction, toInstruction } from "./instruction.ts";
import { pickQuote, QUOTES } from "./quotes.ts";
import { pushIntoBand, snapBox } from "./snap.ts";
import { TEMPLATE_IDS, templateLayout } from "./templates.ts";
import { readableOn, resolvePalette, THEMES, withAlpha } from "./themes.ts";
import { daysBetween, dateParts, isIsoDate } from "./time.ts";

const BASE: WallpaperConfig = { ...DEFAULT_CONFIG, birthday: "1998-10-05" };

describe("config v2", () => {
  it("maps old designs to the closest new one and keeps their left-edge positions", () => {
    const c = normalizeConfig({ widgets: [{ id: "daysLife", variant: "battery", x: 8, y: 38, z: 1 }, { id: "gridLife", variant: "bars", x: 20, y: 46, z: 2 }] } as never);
    assert.deepEqual(c.widgets.map((w) => [w.id, w.variant, w.align]), [["daysLife", "hero", "left"], ["gridLife", "decades", "left"]]);
  });

  it("derives the theme of an old layout from its background", () => {
    assert.equal(normalizeConfig({ bg: "/demo/ember.svg" }).theme, "ember");
    assert.equal(normalizeConfig({ bg: "https://abc.public.blob.vercel-storage.com/bg/x.jpg" }).theme, "photo");
    assert.equal(normalizeConfig({ bg: "/demo/ember.svg", theme: "paper" }).theme, "paper");
  });

  it("cleans quotes, text and the countdown", () => {
    const list = Array.from({ length: 30 }, (_, i) => ({ text: i === 0 ? "   " : `q${i}\nline`, author: "a".repeat(99) }));
    const c = normalizeConfig({ quotes: { source: "mine", show: "pin", pin: 99, list }, text: "x".repeat(200), countdown: { label: "Trip", date: "2099-01-03" } } as never);
    assert.equal(c.quotes.list.length, MAX_QUOTES);
    assert.equal(c.quotes.list[0].text, "q1\nline");
    assert.equal(c.quotes.list[0].author.length, 40);
    assert.equal(c.quotes.pin, MAX_QUOTES - 1);
    assert.equal(c.text.length, 60);
    assert.deepEqual(c.goals[0], { label: "Trip", start: "", date: "2099-01-03", unit: "days", color: "" });
    assert.equal(c.goals.length, 3);
    assert.equal(normalizeConfig({ countdown: { label: "x", date: "2026-02-30" } } as never).goals[0].date, "");
  });

  it("rejects colours that are not #rrggbb", () => {
    const c = normalizeConfig({ accent: "red", widgets: [{ id: "text", color: "#ABCDEF" }, { id: "quote", color: "url(x)" }] } as never);
    assert.equal(c.accent, "");
    assert.deepEqual(c.widgets.map((w) => w.color), ["#abcdef", ""]);
  });

  it("gives the free band for each widget-row position", () => {
    assert.ok(freeBand("top").top > SAFE_AREAS.widgetsTop.bottom);
    assert.ok(freeBand("none").top > SAFE_AREAS.clock.bottom && freeBand("none").top < SAFE_AREAS.widgetsTop.bottom);
    assert.ok(freeBand("bottom").bottom < SAFE_AREAS.widgetsBottom.top);
  });
});

describe("themes", () => {
  it("resolves the palette with an accent and a per-piece colour", () => {
    assert.equal(resolvePalette({ theme: "midnight", accent: "" }).accent, THEMES.midnight.accent);
    assert.equal(resolvePalette({ theme: "midnight", accent: "#00ff00" }).accent, "#00ff00");
    assert.equal(resolvePalette({ theme: "paper", accent: "" }, "#123456").text, "#123456");
    assert.equal(resolvePalette({ theme: "paper", accent: "" }).light, true);
  });

  it("builds rgba colours and picks readable text", () => {
    assert.equal(withAlpha("#ff0000", 0.5), "rgba(255,0,0,0.5)");
    assert.equal(readableOn("#ffffff"), "#111111");
    assert.equal(readableOn("#102030"), "#ffffff");
  });
});

describe("quotes", () => {
  const mine = [{ text: "a", author: "" }, { text: "b", author: "" }];
  it("uses the built-in set by default and when the user has none", () => {
    assert.equal(pickQuote({ source: "builtin", show: "daily", pin: 0, list: mine }, 3), QUOTES[3]);
    assert.equal(pickQuote({ source: "mine", show: "daily", pin: 0, list: [] }, 3), QUOTES[3]);
  });
  it("rotates the user's quotes daily, pins one, and mixes", () => {
    assert.equal(pickQuote({ source: "mine", show: "daily", pin: 0, list: mine }, 3).text, "b");
    assert.equal(pickQuote({ source: "mine", show: "pin", pin: 0, list: mine }, 3).text, "a");
    assert.equal(pickQuote({ source: "mix", show: "daily", pin: 0, list: mine }, 2), QUOTES[0]);
  });
  it("shuffles the same way all day", () => {
    const s = { source: "mine" as const, show: "shuffle" as const, pin: 0, list: mine };
    assert.equal(pickQuote(s, 77), pickQuote(s, 77));
  });
});

describe("dates", () => {
  it("validates and measures dates", () => {
    assert.equal(isIsoDate("2099-12-31"), true);
    assert.equal(isIsoDate("2026-02-30"), false);
    assert.equal(daysBetween("2026-12-11", "2027-01-03"), 23);
    assert.equal(daysBetween("2026-12-11", "2026-12-01"), -10);
    assert.deepEqual(dateParts("2026-12-11"), { year: 2026, month: 11, day: 11 });
  });
});

describe("smart guides", () => {
  const box = (left: number, top: number, width = 20, height = 5) => ({ left, top, width, height });
  it("snaps to the centre of the screen", () => {
    const r = snapBox(box(39.4, 50), []);
    assert.ok(Math.abs(r.dx - 0.6) < 1e-9);
    assert.deepEqual(r.guides[0], { axis: "x", at: 50, label: "Centre" });
  });
  it("does not snap when nothing is near", () => {
    assert.deepEqual(snapBox(box(20, 50), []), { dx: 0, dy: 0, guides: [] });
  });
  it("lines up with another piece's left edge", () => {
    const r = snapBox(box(12.5, 60), [box(12, 40, 30)]);
    assert.ok(Math.abs(r.dx + 0.5) < 1e-9);
  });
  it("repeats the gap between the two pieces above", () => {
    const r = snapBox(box(40, 60.6), [box(40, 30, 20, 10), box(40, 45, 20, 10)], { threshold: 1.2 });
    assert.ok(Math.abs(r.dy + 0.6) < 1e-9);
    assert.equal(r.guides.find((g) => g.axis === "gap")?.label, "5");
  });
  it("snaps to the edge of the free band and pushes pieces out of careful areas", () => {
    const band = freeBand("top");
    assert.ok(Math.abs(snapBox(box(20, band.top + 0.5), [], { band }).dy + 0.5) < 1e-9);
    assert.equal(pushIntoBand(box(20, 20), band), band.top - 20);
    assert.equal(pushIntoBand(box(20, 50), band), 0);
    assert.equal(pushIntoBand(box(20, 84, 20, 6), band), band.bottom - 90);
  });
});

describe("templates", () => {
  it("keep every piece inside the free band for each widget-row position", () => {
    for (const id of TEMPLATE_IDS) for (const row of ["none", "top", "bottom"] as const) {
      const band = freeBand(row);
      const { widgets } = templateLayout(id, row);
      assert.ok(widgets.length > 0, id);
      for (const w of widgets) assert.ok(w.y >= band.top && w.y < band.bottom, `${id}/${row}/${w.id} at ${w.y}`);
      assert.deepEqual(normalizeConfig({ widgets }).widgets, widgets);
    }
  });
  it("the island template fills the bar", () => {
    assert.deepEqual(templateLayout("island", "none").island.items, ["daysLife", "daysYear", "daysWeek"]);
    assert.deepEqual(templateLayout("minimal", "none").island.items, []);
  });
});

describe("instruction", () => {
  it("round-trips a layout", () => {
    const config = normalizeConfig({ ...BASE, theme: "aurora", accent: "#ff4b36", lock: { widgets: "top" }, text: "Hi", ...templateLayout("island", "top") });
    const back = parseInstruction(JSON.stringify(toInstruction(config)), BASE);
    assert.ok(back.ok);
    assert.deepEqual(back.config, config);
    assert.deepEqual(back.notes, []);
  });

  it("never carries the birthday or the photo", () => {
    const text = JSON.stringify(toInstruction({ ...BASE, bg: "https://abc.public.blob.vercel-storage.com/bg/x.jpg" }));
    assert.ok(!text.includes("1998") && !text.includes("blob"));
  });

  it("reads JSON out of a chat reply", () => {
    assert.deepEqual(extractJson('Here you go:\n```json\n{ "theme": "mono" }\n```\nEnjoy!'), { theme: "mono" });
    assert.equal(parseInstruction("not json", BASE).ok, false);
  });

  it("keeps what the instruction leaves out", () => {
    const r = parseInstruction('{ "theme": "mono" }', { ...BASE, text: "keep me" });
    assert.ok(r.ok);
    assert.equal(r.config.theme, "mono");
    assert.equal(r.config.text, "keep me");
    assert.deepEqual(r.config.widgets, BASE.widgets);
    assert.equal(r.config.birthday, BASE.birthday);
  });

  it("skips what it does not know and says so", () => {
    const r = parseInstruction(JSON.stringify({
      lockScreen: { widgets: "under-clock" },
      theme: { name: "neon", accent: "red" },
      pieces: [
        { piece: "clock", design: "big" },
        { piece: "daysLife", design: "island" },
        { piece: "daysLife", design: "hero", x: 7, y: 75, align: "left", size: 88 },
        { piece: "daysLife", design: "ring" },
        { piece: "quote", design: "fancy", y: 10 },
      ],
    }), BASE);
    assert.ok(r.ok);
    assert.equal(r.config.lock.widgets, "top");
    assert.equal(r.config.theme, BASE.theme);
    assert.deepEqual(r.config.island.items, ["daysLife"]);
    assert.deepEqual(r.config.widgets.map((w) => `${w.id}:${w.variant}`), ["daysLife:hero", "quote:classic"]);
    assert.deepEqual([r.config.widgets[0].x, r.config.widgets[0].y, r.config.widgets[0].align, r.config.widgets[0].size], [7, 75, "left", 0.88]);
    assert.equal(r.config.widgets[1].y, freeBand("top").top);
    assert.equal(r.notes.length, 6);
    assert.ok(r.notes.some((n) => n.includes("clock") && n.includes("iOS")));
    assert.ok(r.notes.some((n) => n.includes("careful area")));
  });

  it("accepts sizes and opacity as percentages or fractions", () => {
    const r = parseInstruction(JSON.stringify({ pieces: [{ piece: "text", size: 1.5, opacity: 0.5, y: 50 }, { piece: "quote", size: 150, opacity: 50, y: 60 }] }), BASE);
    assert.ok(r.ok);
    assert.deepEqual(r.config.widgets.map((w) => [w.size, w.opacity]), [[1.5, 0.5], [1.5, 0.5]]);
  });
});

describe("AI guide", () => {
  it("lists every piece and design, the careful areas and valid examples", () => {
    const guide = buildGuide();
    for (const item of WIDGET_CATALOG) {
      assert.ok(guide.includes(`\`${item.id}\``), item.id);
      for (const v of item.variants) assert.ok(guide.includes(`\`${v.id}\``), `${item.id}/${v.id}`);
    }
    assert.ok(guide.includes(String(SAFE_AREAS.clock.bottom)));
    const blocks = [...guide.matchAll(/```json\n([\s\S]*?)\n```/g)].map((m) => m[1]);
    assert.equal(blocks.length, 2);
    for (const block of blocks) {
      const r = parseInstruction(block, BASE);
      assert.ok(r.ok);
      assert.deepEqual(r.notes, []);
    }
  });
  it("adds the current layout to the prompt without personal data", () => {
    const prompt = buildPrompt({ ...BASE, widgets: [placed("text")], text: "hello there" });
    assert.ok(prompt.includes("hello there"));
    assert.ok(!prompt.includes(BASE.birthday));
  });
});
