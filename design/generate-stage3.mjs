// Stage 3 design boards: 10 quote text styling, 11 rings (icons and colours), 12 goal countdown.
// Run: node design/generate-stage3.mjs <out.json>, then
// figcraft-cli run <out.json> --out design/stage3-details.figcraft
import { writeFileSync } from "node:fs";

const C = {
  board: "#e6e6e8", panel: "#ffffff", panel2: "#f5f5f6", field: "#f5f5f6", border: "#ebebed", border2: "#dcdce0",
  text: "#111113", text2: "#3f3f46", muted: "#71717a", dim: "#a1a1aa", accent: "#3b6fd4", accentSoft: "#e8f0fd", primary: "#111113",
  green: "#16a34a", amber: "#b45309", amberSoft: "#fef3c7", redSoft: "#fee2e2", red: "#b91c1c",
};
// Ring colour by how much time is left.
const LEFT = { plenty: "#34d399", half: "#facc15", low: "#fb923c", last: "#f87171" };
const leftColor = (f) => (f > 0.5 ? LEFT.plenty : f > 0.25 ? LEFT.half : f > 0.1 ? LEFT.low : LEFT.last);
const OLD = { life: "#f97316", year: "#4ade80", week: "#facc15" };
const WALL = ["#070b14", "#1b1436", "#2a1a4a"], WALL2 = ["#0b1020", "#10243a", "#1b3a4a"], ORANGE = "#ff8a3d";

const lin = (stops, from = [0.5, 0], to = [0.5, 1]) => [{ type: "linearGradient", stops, from, to }];
const T = (text, x, y, o = {}) => ({
  type: "text", x, y, text, name: o.name ?? String(text).slice(0, 28), ...(o.w ? { width: o.w } : {}),
  props: {
    fontFamily: o.font ?? "Inter", fontSize: o.size ?? 13, fontWeight: o.weight ?? 400, fill: o.color ?? C.text2, textAlign: o.align ?? "left",
    textAutoResize: o.w ? "height" : "widthAndHeight",
    ...(o.ls !== undefined ? { letterSpacing: o.ls } : {}), ...(o.lh ? { lineHeight: o.lh } : {}), ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
  },
});
const R = (x, y, w, h, o = {}) => ({
  type: o.ellipse ? "ellipse" : "rectangle", x, y, width: w, height: h, name: o.name ?? "rect",
  props: {
    ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }), ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: "inside" } : {}),
    ...(o.radius !== undefined && !o.ellipse ? { cornerRadius: o.radius } : {}), ...(o.opacity !== undefined ? { opacity: o.opacity } : {}), ...(o.arc ? o.arc : {}),
  },
});
const V = (path, o = {}) => ({ type: "vector", x: 0, y: 0, path, closed: true, name: o.name ?? "vector", props: { fill: o.fill ?? "none" } });
const F = (name, x, y, w, h, o = {}, children = []) => ({
  type: "frame", x, y, width: w, height: h, name,
  props: { ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }), ...(o.radius !== undefined ? { cornerRadius: o.radius } : {}), clip: true, ...(o.stroke ? { stroke: o.stroke, strokeAlign: "inside" } : {}) },
  children: [children].flat(Infinity).filter(Boolean),
});

// ---------- editor controls ----------
const caps = (t, x, y) => T(t, x, y, { size: 11, weight: 600, color: C.dim, ls: 0.8 });
const seg = (x, y, w, options, active) => {
  const cw = (w - 6) / options.length;
  return [R(x, y, w, 34, { fill: C.field, radius: 10 }), ...options.map((t, i) => [i === active ? R(x + 3 + i * cw, y + 3, cw, 28, { fill: "#ffffff", stroke: C.border2, radius: 8 }) : null, T(t, x + 3 + i * cw, y + 9, { size: 12, weight: i === active ? 600 : 500, color: i === active ? C.text : C.muted, w: cw, align: "center" })])];
};
const slider = (x, y, w, label, value, frac) => [T(label, x, y, { size: 12.5, color: C.text2 }), T(value, x + w - 70, y, { size: 12.5, weight: 600, color: C.text, w: 70, align: "right" }), R(x, y + 26, w, 4, { fill: C.border2, radius: 2 }), R(x, y + 26, w * frac, 4, { fill: C.primary, radius: 2 }), R(x + w * frac - 8, y + 20, 16, 16, { fill: "#ffffff", stroke: C.primary, sw: 2, ellipse: true })];
const toggle = (x, y, w, label, on, hint) => [T(label, x, y + 2, { size: 12.5, color: C.text2 }), hint ? T(hint, x, y + 21, { size: 11, color: C.dim, w: w - 60 }) : null, R(x + w - 38, y, 38, 22, { fill: on ? C.primary : C.border2, radius: 11 }), R(x + w - (on ? 20 : 36), y + 2, 18, 18, { fill: "#ffffff", ellipse: true })];
const field = (x, y, w, label, value) => [T(label, x, y, { size: 11.5, color: C.muted }), R(x, y + 20, w, 36, { fill: C.field, stroke: C.border, radius: 10 }), T(value, x + 12, y + 30, { size: 12.5, color: C.text })];
const bullet = (x, y, t, w) => [R(x, y + 7, 6, 6, { fill: C.primary, ellipse: true }), T(t, x + 16, y, { size: 12.5, color: C.text2, w, lh: "145%" })];
const header = (title, sub) => [T(title, 60, 50, { size: 28, weight: 600, color: C.text }), T(sub, 60, 92, { size: 15, color: C.muted, w: 1340, lh: "150%" })];

// ---------- rings ----------
// Ring that shows a fraction; `start` in degrees from the top.
const ring = (cx, cy, d, frac, color, track = "#ffffff29", start = 0, inner = 0.78) => [
  R(cx - d / 2, cy - d / 2, d, d, { fill: track, ellipse: true, arc: { arcInner: inner } }),
  frac > 0 ? R(cx - d / 2, cy - d / 2, d, d, { fill: color, ellipse: true, arc: { arcStart: -90 + start, arcSweep: Math.max(4, 360 * frac), arcInner: inner } }) : null,
];
// Old icons (what the site draws today).
const oldIcon = (kind, cx, cy, s, c) => {
  if (kind === "life") { const w = s * 0.5, h = s * 0.62; return [V(`M ${cx - w / 2} ${cy - h / 2} L ${cx + w / 2} ${cy - h / 2} L ${cx} ${cy} L ${cx + w / 2} ${cy + h / 2} L ${cx - w / 2} ${cy + h / 2} L ${cx} ${cy} Z`, { fill: c })]; }
  if (kind === "year") return [R(cx - s * 0.17, cy - s * 0.17, s * 0.34, s * 0.34, { fill: c, ellipse: true }), ...Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, r = s * 0.045; return R(cx + Math.cos(a) * s * 0.31 - r, cy + Math.sin(a) * s * 0.31 - r, r * 2, r * 2, { fill: c, ellipse: true }); })];
  const d = s * 0.12, g = s * 0.07;
  return Array.from({ length: 7 }, (_, i) => { const row = i < 4 ? 0 : 1, col = row ? i - 4 : i, n = row ? 3 : 4, rw = n * d + (n - 1) * g; return R(cx - rw / 2 + col * (d + g), cy + (row ? g / 2 : -(d + g / 2)), d, d, { fill: c, ellipse: true, opacity: i < 5 ? 1 : 0.35 }); });
};
// New glyphs: hourglass with caps and sand (life), calendar page (year), seven day bars (week), flag (goal).
const glyph = (kind, cx, cy, s, c) => {
  if (kind === "life") {
    const w = s * 0.46, h = s * 0.6, cap = s * 0.07;
    return [
      R(cx - w / 2 - s * 0.04, cy - h / 2 - cap, w + s * 0.08, cap, { fill: c, radius: cap / 2 }), R(cx - w / 2 - s * 0.04, cy + h / 2, w + s * 0.08, cap, { fill: c, radius: cap / 2 }),
      V(`M ${cx - w / 2} ${cy - h / 2} L ${cx + w / 2} ${cy - h / 2} L ${cx + s * 0.05} ${cy} L ${cx + w / 2} ${cy + h / 2} L ${cx - w / 2} ${cy + h / 2} L ${cx - s * 0.05} ${cy} Z`, { fill: c + "59" }),
      V(`M ${cx - w * 0.3} ${cy - h * 0.2} L ${cx + w * 0.3} ${cy - h * 0.2} L ${cx} ${cy} Z`, { fill: c }),
      V(`M ${cx - w / 2} ${cy + h / 2} L ${cx + w / 2} ${cy + h / 2} L ${cx + w * 0.22} ${cy + h * 0.24} L ${cx - w * 0.22} ${cy + h * 0.24} Z`, { fill: c }),
    ];
  }
  if (kind === "year") {
    const w = s * 0.6, h = s * 0.56, x = cx - w / 2, y = cy - h / 2 + s * 0.03, r = s * 0.1, dot = s * 0.085, gx = (w - s * 0.16 - dot * 3) / 2;
    return [
      R(x, y, w, h, { fill: c + "40", radius: r }), R(x, y, w, h * 0.3, { fill: c, radius: r }), R(x, y + h * 0.15, w, h * 0.15, { fill: c }),
      R(x + w * 0.22, y - s * 0.07, s * 0.07, s * 0.14, { fill: c, radius: s * 0.035 }), R(x + w * 0.78 - s * 0.07, y - s * 0.07, s * 0.07, s * 0.14, { fill: c, radius: s * 0.035 }),
      ...Array.from({ length: 6 }, (_, i) => R(x + s * 0.08 + (i % 3) * (dot + gx), y + h * 0.42 + Math.floor(i / 3) * (dot + s * 0.07), dot, dot, { fill: c, radius: dot * 0.3, opacity: i < 5 ? 1 : 0.4 })),
    ];
  }
  if (kind === "week") {
    const bw = s * 0.06, g = s * 0.035, total = 7 * bw + 6 * g, h = s * 0.5;
    return Array.from({ length: 7 }, (_, i) => { const today = i === 4, bh = today ? h : h * 0.62; return R(cx - total / 2 + i * (bw + g), cy + h / 2 - bh, bw, bh, { fill: c, radius: bw / 2, opacity: i <= 4 ? 1 : 0.35 }); });
  }
  const x = cx - s * 0.2, y = cy - s * 0.3;
  return [R(x, y, s * 0.07, s * 0.62, { fill: c, radius: s * 0.035 }), V(`M ${x + s * 0.07} ${y + s * 0.03} L ${x + s * 0.5} ${y + s * 0.03} L ${x + s * 0.4} ${y + s * 0.17} L ${x + s * 0.5} ${y + s * 0.31} L ${x + s * 0.07} ${y + s * 0.31} Z`, { fill: c })];
};
// Horizontal island pill with ring items: [kind, frac, color, label, start, mode]
const pill = (x, y, items, o = {}) => {
  const step = 74, h = 92, w = items.length * step + 20;
  return [R(x, y, w, h, { fill: "#000000", radius: 30 }), ...items.map(([kind, frac, color, label, start = 0], i) => {
    const cx = x + 10 + step * i + step / 2, cy = y + 34;
    return [ring(cx, cy, 40, frac, color, "#ffffff29", start), o.number ? T(o.number[i], cx - 20, cy - 8, { size: 13, weight: 600, color: "#ffffff", w: 40, align: "center" }) : (o.old ? oldIcon : glyph)(kind, cx, cy, 25, "#ffffff"), T(label, cx - 36, cy + 28, { size: 11, weight: 500, color: "#ffffff", w: 72, align: "center" })];
  })];
};

// ================= Board 10: quote text styling =================
const tile = (x, y, w, h, title, sub, kids, bg = WALL) => [F(`tile ${title}`, x, y, w, h, { fills: lin(bg), radius: 20 }, kids), T(title, x + 4, y + h + 12, { size: 13.5, weight: 600, color: C.text }), T(sub, x + 4, y + h + 32, { size: 12, color: C.muted, w: w - 8, lh: "145%" })];
const IX = 60, IY = 170, IW = 360, PX = IX + 24, PW = IW - 48;
const TX = 460, TW = 480, TH = 250;
const board10 = F("10 · Quote text styling", 0, 0, 1500, 1010, { fill: C.board }, [
  header("3 · Style the quote text", "Select the quote and the panel on the right gets a Text style section. The style belongs to the quote piece, so it stays the same when the quote changes each day."),
  R(IX, IY, IW, 790, { fill: C.panel, stroke: C.border, radius: 22 }),
  T("Quote", PX, IY + 22, { size: 17, weight: 600, color: C.text }), R(PX + 262, IY + 22, 50, 22, { fill: C.accentSoft, radius: 11 }), T("New", PX + 262, IY + 26, { size: 11, weight: 600, color: C.accent, w: 50, align: "center" }),
  caps("DESIGN", PX, IY + 64), seg(PX, IY + 84, PW, ["Classic", "Card", "Minimal"], 0),
  caps("TEXT STYLE", PX, IY + 140),
  T("Weight", PX, IY + 166, { size: 12.5, color: C.text2 }), seg(PX + 90, IY + 158, PW - 90, ["Regular", "Medium", "Bold"], 2),
  T("Align", PX, IY + 210, { size: 12.5, color: C.text2 }), seg(PX + 90, IY + 202, PW - 90, ["Left", "Centre", "Right"], 1),
  T("Letters", PX, IY + 254, { size: 12.5, color: C.text2 }), seg(PX + 90, IY + 246, PW - 90, ["As typed", "UPPERCASE"], 1),
  T("Font", PX, IY + 298, { size: 12.5, color: C.text2 }), seg(PX + 90, IY + 290, PW - 90, ["Sans", "Serif"], 0),
  slider(PX, IY + 344, PW, "Line width", "Medium", 0.55),
  slider(PX, IY + 396, PW, "Line spacing", "1.3", 0.4),
  slider(PX, IY + 448, PW, "Letter spacing", "+2", 0.5),
  R(PX, IY + 500, PW, 1, { fill: C.border }),
  caps("SHOW", PX, IY + 518),
  toggle(PX, IY + 544, PW, "Author name", true),
  toggle(PX, IY + 584, PW, "Quote mark  “", false),
  toggle(PX, IY + 624, PW, "Colour *starred* words", true, "Type stars around words to give them the accent colour."),
  R(PX, IY + 680, PW, 1, { fill: C.border }),
  caps("ALREADY THERE", PX, IY + 698), T("Size, colour, opacity and position stay where they are now.", PX, IY + 720, { size: 12, color: C.muted, w: PW, lh: "145%" }),

  tile(TX, IY, TW, TH, "Bold · uppercase · centre · wide letters", "The poster look. Good under the clock or at the bottom.", [
    T("REST. RESET.\nRESTART. REFOCUS.", 0, 84, { size: 25, weight: 700, color: "#ffffff", w: TW, align: "center", ls: 2.5, lh: "135%" }),
    T("AS MANY TIMES AS YOU NEED", 0, 170, { size: 10.5, weight: 500, color: "#ffffff99", w: TW, align: "center", ls: 2.4 }),
  ]),
  tile(TX + TW + 20, IY, TW, TH, "Starred words take the accent colour", "You type: Do the *hard thing* first.", [
    T("Do the", 44, 62, { size: 32, weight: 700, color: "#ffffff" }), T("hard thing", 44, 104, { size: 32, weight: 700, color: ORANGE }), T("first.", 44, 146, { size: 32, weight: 700, color: "#ffffff" }),
  ], WALL2),
  tile(TX, IY + TH + 90, TW, TH, "Regular · left · narrow lines · author", "Quiet and small, for a corner of the wallpaper.", [
    R(44, 66, 3, 112, { fill: ORANGE, radius: 2 }),
    T("Small steps,\nevery single day,\nadd up.", 62, 62, { size: 20, weight: 400, color: "#ffffff", lh: "145%" }),
    T("—  My own words", 62, 160, { size: 11.5, color: "#ffffff99" }),
  ], WALL2),
  tile(TX + TW + 20, IY + TH + 90, TW, TH, "Serif · centre · quote mark", "Needs one more free font file. I would ask before downloading it.", [
    T("“", 0, 36, { size: 54, weight: 400, color: ORANGE, w: TW, align: "center", font: "Georgia" }),
    T("Make today count,\nnot just pass.", 0, 96, { size: 26, weight: 400, color: "#ffffff", w: TW, align: "center", lh: "135%", font: "Georgia" }),
  ]),
  R(TX, IY + 2 * TH + 180, 2 * TW + 20, 110, { fill: C.panel, stroke: C.border, radius: 18 }),
  bullet(TX + 22, IY + 2 * TH + 198, "Works for all three quote designs and for your own quotes and the built-in ones.", 430),
  bullet(TX + 22, IY + 2 * TH + 244, "The phone preview and the PNG use the same drawing code, so they keep matching.", 430),
  bullet(TX + 510, IY + 2 * TH + 198, "No italic: the Geist font has no italic style. Serif is the alternative.", 430),
  bullet(TX + 510, IY + 2 * TH + 244, "The AI guide and layout JSON get the same options, so an AI can set them too.", 430),
]);

// ================= Board 11: rings =================
const usedLife = 0.35, leftLife = 0.65, leftYear = 20 / 365, leftWeek = 2 / 7;
const bigRing = (cx, cy, kind, frac, label, sub, mode) => [
  ring(cx, cy, 96, frac, leftColor(frac), "#ffffff24", 360 * (1 - frac), 0.8),
  mode === "number" ? [T(label, cx - 40, cy - 17, { size: 26, weight: 600, color: "#ffffff", w: 80, align: "center" })] : glyph(kind, cx, cy, 56, "#ffffff"),
  T(sub, cx - 60, cy + 58, { size: 12, weight: 600, color: "#ffffff", w: 120, align: "center", ls: mode === "number" ? 1.6 : 0 }),
];
const CX2 = 800;
const board11 = F("11 · Rings, icons and colours", 0, 1100, 1500, 1010, { fill: C.board }, [
  header("4 · Rings that match their numbers", "Today the ring fills with time used while the label counts days left, and each ring has one fixed colour. New rule: ring, number and colour all describe the same thing."),

  R(60, 170, 700, 250, { fill: C.panel, stroke: C.border, radius: 22 }),
  R(84, 192, 52, 22, { fill: C.redSoft, radius: 11 }), T("Now", 84, 196, { size: 11, weight: 600, color: C.red, w: 52, align: "center" }),
  F("now strip", 84, 228, 280, 168, { fills: lin(WALL), radius: 18 }, pill(19, 38, [["life", usedLife, OLD.life, "35%"], ["year", 0.945, OLD.year, "20d"], ["week", 5 / 7, OLD.week, "2d"]], { old: true })),
  bullet(392, 232, "Life: the ring shows 35% used. Nothing says that 65% is left.", 330),
  bullet(392, 286, "Year: 20 days left, but the ring is almost full and green.", 330),
  bullet(392, 340, "Colours are fixed: orange, green, yellow. They never react.", 330),

  R(60, 440, 700, 250, { fill: C.panel, stroke: C.border, radius: 22 }),
  R(84, 462, 52, 22, { fill: "#dcfce7", radius: 11 }), T("New", 84, 466, { size: 11, weight: 600, color: C.green, w: 52, align: "center" }),
  F("new strip", 84, 498, 280, 168, { fills: lin(WALL), radius: 18 }, pill(19, 38, [["life", leftLife, leftColor(leftLife), "65% left", 360 * usedLife], ["year", leftYear, leftColor(leftYear), "20d left", 360 * (1 - leftYear)], ["week", leftWeek, leftColor(leftWeek), "2d left", 360 * (1 - leftWeek)]])),
  bullet(392, 502, "The ring is what is left, and it shrinks as time passes.", 330),
  bullet(392, 538, "The label always says “left” (or “used”, if you switch).", 330),
  bullet(392, 574, "20 days left in the year is 5% of it, so the ring is red.", 330),
  bullet(392, 610, "65% of life left is plenty, so it is green.", 330),

  R(60, 710, 700, 240, { fill: C.panel, stroke: C.border, radius: 22 }),
  T("Colour follows the time left", 84, 732, { size: 16, weight: 600, color: C.text }),
  ...[["More than half", "over 50%", LEFT.plenty, 0.5], ["Getting on", "25 to 50%", LEFT.half, 0.25], ["Running low", "10 to 25%", LEFT.low, 0.15], ["Last stretch", "under 10%", LEFT.last, 0.1]].map(([t, s, c], i) => [
    R(84 + i * 163, 774, 155, 10, { fill: c, radius: 5 }), T(t, 84 + i * 163, 794, { size: 12.5, weight: 600, color: C.text }), T(s, 84 + i * 163, 813, { size: 11.5, color: C.muted }),
  ]),
  T("Colour", 84, 866, { size: 12.5, color: C.text2 }), seg(150, 858, 330, ["By time left", "Accent", "My colours"], 0),
  ...[LEFT.plenty, "#5aa2ff", "#ffffff"].map((c, i) => [R(506 + i * 76, 858, 34, 34, { fill: c, ellipse: true, stroke: C.border2 }), T(["Life", "Year", "Week"][i], 544 + i * 76, 868, { size: 11.5, color: C.muted })]),
  T("“My colours” lets you pick one colour for each ring; it then stays fixed.", 84, 908, { size: 12, color: C.muted }),

  R(CX2, 170, 640, 520, { fill: C.panel, stroke: C.border, radius: 22 }),
  T("New icons: pick a style", CX2 + 24, 192, { size: 16, weight: 600, color: C.text }),
  T("A · Glyphs", CX2 + 24, 232, { size: 13, weight: 600, color: C.text }), T("Hourglass with sand, calendar page, week bars with today taller, flag for a goal.", CX2 + 110, 233, { size: 12, color: C.muted }),
  F("icons A", CX2 + 24, 260, 592, 180, { fills: lin(WALL), radius: 18 }, [
    bigRing(86, 78, "life", leftLife, "", "65% left"), bigRing(226, 78, "year", leftYear, "", "20d left"), bigRing(366, 78, "week", leftWeek, "", "2d left"), bigRing(506, 78, "goal", 50 / 90, "", "50d left"),
  ]),
  T("B · Numbers", CX2 + 24, 462, { size: 13, weight: 600, color: C.text }), T("The number sits inside the ring and the caption names it. Easiest to read at a glance.", CX2 + 122, 463, { size: 12, color: C.muted }),
  F("icons B", CX2 + 24, 490, 592, 180, { fills: lin(WALL), radius: 18 }, [
    bigRing(86, 78, "life", leftLife, "65%", "LIFE", "number"), bigRing(226, 78, "year", leftYear, "20", "DAYS · 2026", "number"), bigRing(366, 78, "week", leftWeek, "2", "DAYS · WEEK", "number"), bigRing(506, 78, "goal", 50 / 90, "50", "DAYS · IELTS", "number"),
  ]),

  R(CX2, 710, 640, 240, { fill: C.panel, stroke: C.border, radius: 22 }),
  T("New ring settings", CX2 + 24, 732, { size: 16, weight: 600, color: C.text }),
  T("Ring shows", CX2 + 24, 782, { size: 12.5, color: C.text2 }), seg(CX2 + 124, 774, 240, ["Time left", "Time used"], 0),
  T("Label", CX2 + 24, 826, { size: 12.5, color: C.text2 }), seg(CX2 + 124, 818, 240, ["Percent", "Days", "Auto"], 2),
  T("Icon", CX2 + 24, 870, { size: 12.5, color: C.text2 }), seg(CX2 + 124, 862, 240, ["Glyph", "Number"], 0),
  bullet(CX2 + 392, 776, "Applies to the island bar and to the Ring design of the life piece.", 210),
  bullet(CX2 + 392, 840, "Auto label: percent for life, days for year and week.", 210),
  T("With “Time used” the colours run the other way: green while little is used, red near the end.", CX2 + 24, 912, { size: 12, color: C.muted }),
]);

// ================= Board 12: goal countdown =================
// Example: today 11 Dec 2026, goal 1 Nov 2026 -> 30 Jan 2027: 90 days, day 41, 50 left.
const GF = 50 / 90, GC = leftColor(GF);
const GX = 430, GW = 320, GH = 250;
const board12 = F("12 · Goal countdown", 0, 2200, 1500, 1010, { fill: C.board }, [
  header("5 · New piece: Goal countdown", "Give a goal a name, a start date and an end date. The wallpaper shows the days left and how far through you are, and updates every day when the Shortcut runs."),

  R(60, 170, 340, 780, { fill: C.panel, stroke: C.border, radius: 22 }),
  T("Goals", 84, 192, { size: 17, weight: 600, color: C.text }), T("1 of 3", 330, 196, { size: 12, color: C.dim }),
  R(84, 234, 292, 372, { fill: "#ffffff", stroke: C.accent, radius: 16 }),
  field(100, 250, 260, "Name", "IELTS exam"),
  field(100, 320, 124, "Start date", "1 Nov 2026"), field(236, 320, 124, "End date", "30 Jan 2027"),
  T("Count in", 100, 398, { size: 11.5, color: C.muted }), seg(100, 418, 260, ["Days", "Weeks + days"], 0),
  T("Colour", 100, 470, { size: 11.5, color: C.muted }), seg(100, 490, 260, ["By time left", "Accent", "Pick"], 0),
  R(100, 540, 260, 50, { fill: C.panel2, radius: 10 }), T("90 days in total  ·  day 41  ·  50 left", 100, 557, { size: 12, weight: 500, color: C.text2, w: 260, align: "center" }),
  R(84, 620, 292, 40, { stroke: C.border2, radius: 12, fill: "#ffffff" }), T("+  Add a goal", 84, 632, { size: 12.5, weight: 600, color: C.text, w: 292, align: "center" }),
  caps("ADD TO THE WALLPAPER", 84, 690), 
  ...[["Card", true], ["Ring", false], ["Line", false], ["Island", false]].map(([t, on], i) => [R(84 + i * 74, 714, 68, 34, { fill: on ? C.primary : C.field, radius: 10 }), T(t, 84 + i * 74, 723, { size: 12, weight: 600, color: on ? "#ffffff" : C.muted, w: 68, align: "center" })]),
  T("Your existing Countdown piece keeps working: it becomes a goal with no start date (days only, no progress bar).", 84, 772, { size: 12, color: C.muted, w: 292, lh: "145%" }),
  T("The start date is optional. Without it you still get the days left.", 84, 852, { size: 12, color: C.muted, w: 292, lh: "145%" }),

  tile(GX, 170, GW, GH, "Card", "Name, days left, progress bar, both dates.", [
    R(25, 30, 270, 190, { fill: "#ffffff14", radius: 22 }),
    T("IELTS EXAM", 50, 48, { size: 10.5, weight: 600, color: "#ffffffa6", ls: 2 }),
    T("50", 50, 66, { size: 58, weight: 600, color: "#ffffff", ls: -1.5 }), T("days left", 126, 104, { size: 14, color: "#ffffffa6" }),
    R(50, 150, 230, 8, { fill: "#ffffff24", radius: 4 }), R(50, 150, 230 * (1 - GF), 8, { fill: GC, radius: 4 }),
    T("1 Nov", 50, 168, { size: 10.5, color: "#ffffff99" }), T("Day 41 of 90", 50, 168, { size: 10.5, weight: 600, color: "#ffffff", w: 230, align: "center" }), T("30 Jan", 50, 168, { size: 10.5, color: "#ffffff99", w: 230, align: "right" }),
  ]),
  tile(GX + GW + 20, 170, GW, GH, "Ring", "Days left inside a ring that shrinks.", [
    ring(160, 110, 150, GF, GC, "#ffffff24", 360 * (1 - GF), 0.86),
    T("50", 100, 72, { size: 44, weight: 600, color: "#ffffff", w: 120, align: "center", ls: -1 }), T("DAYS LEFT", 100, 126, { size: 9.5, weight: 600, color: "#ffffffa6", w: 120, align: "center", ls: 1.8 }),
    T("IELTS exam", 0, 204, { size: 13, weight: 600, color: "#ffffff", w: GW, align: "center" }),
  ], WALL2),
  tile(GX + 2 * (GW + 20), 170, GW, GH, "Line", "One thin line of text with a bar under it.", [
    T("IELTS exam", 35, 96, { size: 15, weight: 600, color: "#ffffff" }), T("50 days left", 35, 96, { size: 15, color: "#ffffffa6", w: 250, align: "right" }),
    R(35, 128, 250, 4, { fill: "#ffffff24", radius: 2 }), R(35, 128, 250 * (1 - GF), 4, { fill: GC, radius: 2 }),
  ]),
  tile(GX, 510, GW, GH, "In the island bar", "A fourth ring next to life, year and week.", [
    pill(2, 78, [["life", leftLife, leftColor(leftLife), "65% left", 360 * usedLife], ["year", leftYear, leftColor(leftYear), "20d left", 360 * (1 - leftYear)], ["week", leftWeek, leftColor(leftWeek), "2d left", 360 * (1 - leftWeek)], ["goal", GF, GC, "50d left", 360 * (1 - GF)]]),
  ], WALL2),

  R(GX + GW + 20, 510, 2 * GW + 20, 330, { fill: C.panel, stroke: C.border, radius: 22 }),
  T("What it shows over time", GX + GW + 44, 532, { size: 16, weight: 600, color: C.text }),
  ...[
    ["Before the start", "Starts in 12 days", "No bar yet; the ring is full.", "#ffffff", 1],
    ["While running", "50 days left · day 41 of 90", "The colour follows the time left, like the other rings.", GC, GF],
    ["Last tenth", "6 days left", "Turns red so the end is hard to miss.", LEFT.last, 0.07],
    ["After the end", "Done · 30 Jan", "Stays for 7 days, then the piece hides itself.", "#ffffff", 0],
  ].map(([t, big, s, c, f], i) => [
    F(`state ${i}`, GX + GW + 44, 574 + i * 62, 52, 52, { fills: lin(WALL), radius: 14 }, ring(26, 26, 34, f, c, "#ffffff30", 360 * (1 - f), 0.72)),
    T(t, GX + GW + 112, 578 + i * 62, { size: 11.5, color: C.muted }), T(big, GX + GW + 112, 596 + i * 62, { size: 14, weight: 600, color: C.text }),
    T(s, GX + GW + 350, 588 + i * 62, { size: 12, color: C.text2, w: 280, lh: "145%" }),
  ]),
  R(GX, 870, 3 * GW + 40, 80, { fill: C.panel, stroke: C.border, radius: 18 }),
  bullet(GX + 22, 886, "Up to 3 goals. Each goal piece picks which goal it shows.", 300),
  bullet(GX + 350, 886, "Dates are counted in your time zone, the same way as the year and week.", 290),
  bullet(GX + 690, 886, "The AI guide and layout JSON learn the goal piece too.", 270),
]);

const frames = [board10, board11, board12];
const script = [{ command: "page.setBackground", params: { color: C.board } }, ...frames.map((f) => ({ command: "node.create", params: { ...f, select: false } }))];
writeFileSync(process.argv[2], JSON.stringify(script));
console.log("frames", frames.length);
