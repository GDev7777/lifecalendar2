// Stage 2, extra board: layouts matched to the user's demo wallpaper, with the widget row at the bottom.
// Run: node design/generate-wallpaper-match.mjs <out.json>, then
// figcraft-cli run <out.json> --out design/stage2-wallpaper-match.figcraft
// The script relies on ids in a fresh document: board = 2, bezels = 3..5, screens = 6..8.
import { writeFileSync } from "node:fs";

const PHOTO = "D:/project/lifecalendar2/design/assets/demo-wallpaper.jpg";
const C = {
  board: "#e6e6e8", panel: "#ffffff", panel2: "#f5f5f6", field: "#f5f5f6", border: "#ebebed", border2: "#dcdce0",
  text: "#111113", text2: "#3f3f46", muted: "#71717a", dim: "#a1a1aa", accent: "#3b6fd4", accentSoft: "#e8f0fd", guide: "#ff4d8d", primary: "#111113",
};
// Colours picked from the photo: suit red, sky blue, cloud white.
const RING = { life: "#ff4b36", year: "#5aa2ff", week: "#ffffff" };

const T = (text, x, y, o = {}) => ({
  type: "text", x, y, text, name: o.name ?? String(text).slice(0, 28), ...(o.w ? { width: o.w } : {}),
  props: {
    fontFamily: "Inter", fontSize: o.size ?? 13, fontWeight: o.weight ?? 400, fill: o.color ?? C.text2, textAlign: o.align ?? "left",
    textAutoResize: o.w ? "height" : "widthAndHeight",
    ...(o.ls !== undefined ? { letterSpacing: o.ls } : {}), ...(o.lh ? { lineHeight: o.lh } : {}), ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    ...(o.effects ? { effects: o.effects } : {}),
  },
});
const R = (x, y, w, h, o = {}) => ({
  type: o.ellipse ? "ellipse" : "rectangle", x, y, width: w, height: h, name: o.name ?? "rect",
  props: {
    fill: o.fill ?? "none", ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: "inside" } : {}),
    ...(o.radius !== undefined && !o.ellipse ? { cornerRadius: o.radius } : {}), ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    ...(o.arc ? o.arc : {}), ...(o.effects ? { effects: o.effects } : {}), ...(o.dashes ? { dashes: o.dashes } : {}),
  },
});
const V = (path, o = {}) => ({ type: "vector", x: 0, y: 0, path, closed: true, name: o.name ?? "vector", props: { fill: o.fill ?? "none", ...(o.effects ? { effects: o.effects } : {}) } });
const F = (name, x, y, w, h, o = {}, children = []) => ({
  type: "frame", x, y, width: w, height: h, name,
  props: { fill: o.fill ?? "none", ...(o.radius !== undefined ? { cornerRadius: o.radius } : {}), clip: true, ...(o.stroke ? { stroke: o.stroke, strokeAlign: "inside" } : {}) },
  children: [children].flat(Infinity).filter(Boolean),
});
const textShadow = [{ type: "dropShadow", color: "#00000073", offset: [0, 2], radius: 10, visible: true }];
const bezelShadow = [{ type: "dropShadow", color: "#00000038", offset: [0, 24], radius: 60, visible: true }];

const W = 300, H = Math.round((W * 852) / 393), k = W / 393;
// Careful areas (fractions of the height). Bottom widget row is an estimate until checked on a real screenshot.
const SAFE = { date: [0.092, 0.128], clock: [0.136, 0.273], widgetsTop: [0.281, 0.385], widgetsBottom: [0.742, 0.846], buttons: [0.865, 0.948] };

function widgets(y0, y1) {
  const wy = H * y0 + 2, wh = H * (y1 - y0) - 4, c = "#ffffff";
  return [
    R(W * 0.06, wy, W * 0.42, wh, { fill: "#00000059", radius: 16 * k, name: "iOS widget (overlay)" }),
    R(W * 0.1, wy + wh * 0.3, wh * 0.4, wh * 0.4, { fill: c, ellipse: true, opacity: 0.85 }), R(W * 0.1 + wh * 0.55, wy + wh * 0.32, W * 0.16, 5 * k, { fill: c, radius: 3, opacity: 0.9 }), R(W * 0.1 + wh * 0.55, wy + wh * 0.56, W * 0.11, 4 * k, { fill: c, radius: 2, opacity: 0.55 }),
    R(W * 0.52, wy, W * 0.42, wh, { fill: "#00000059", radius: 16 * k, name: "iOS widget (overlay)" }),
    R(W * 0.56, wy + wh * 0.3, W * 0.24, 5 * k, { fill: c, radius: 3, opacity: 0.9 }), R(W * 0.56, wy + wh * 0.56, W * 0.3, 4 * k, { fill: c, radius: 2, opacity: 0.55 }),
  ];
}
function overlay(widgetRow) {
  return [
    T("Fri 11 Dec", 0, H * 0.097, { size: 17 * k, color: "#ffffff", w: W, align: "center", weight: 600, effects: textShadow, name: "iOS date (overlay)" }),
    T("8:39", 0, H * 0.128, { size: 100 * k, color: "#ffffff", w: W, align: "center", weight: 600, effects: textShadow, name: "iOS clock (overlay)" }),
    widgetRow === "top" ? widgets(...SAFE.widgetsTop) : widgetRow === "bottom" ? widgets(...SAFE.widgetsBottom) : null,
    R(W * 0.1, H * SAFE.buttons[0], W * 0.18, W * 0.18, { fill: "#00000073", ellipse: true, name: "flashlight (overlay)" }),
    R(W * 0.72, H * SAFE.buttons[0], W * 0.18, W * 0.18, { fill: "#00000073", ellipse: true, name: "camera (overlay)" }),
    R(W / 2 - 66 * k, H - 12 * k, 132 * k, 5 * k, { fill: "#ffffff", radius: 3 }),
  ];
}
// Left-edge island bar with concave flares; a = along the edge (y), d = depth from the edge (x).
function leftBar(centerY, items) {
  const depth = 58 * k, step = 72 * k, flare = 20 * k, len = items.length * step + 14 * k, a0 = centerY - len / 2, a1 = centerY + len / 2, r = depth / 2, q = 0.5523;
  const p = (a, d) => `${d.toFixed(2)} ${a.toFixed(2)}`;
  const path = [`M ${p(a0 - flare, 0)}`, `Q ${p(a0, 0)} ${p(a0, flare)}`, `L ${p(a0, depth - r)}`, `C ${p(a0, depth - r + r * q)} ${p(a0 + r - r * q, depth)} ${p(a0 + r, depth)}`, `L ${p(a1 - r, depth)}`, `C ${p(a1 - r + r * q, depth)} ${p(a1, depth - r + r * q)} ${p(a1, depth - r)}`, `L ${p(a1, flare)}`, `Q ${p(a1, 0)} ${p(a1 + flare, 0)}`, "Z"].join(" ");
  const out = [V(path, { fill: "#000000", name: "island bar (left edge)" })];
  items.forEach(([color, frac, label], i) => {
    const d = 36 * k, cx = depth / 2, cy = a0 + 7 * k + step * i + step / 2 - 7 * k;
    out.push(R(cx - d / 2, cy - d / 2, d, d, { fill: "#ffffff29", ellipse: true, arc: { arcInner: 0.8 } }), R(cx - d / 2, cy - d / 2, d, d, { fill: color, ellipse: true, arc: { arcStart: -90, arcSweep: 360 * frac, arcInner: 0.8 } }));
    out.push(T(label, cx - 30 * k, cy + d / 2 + 4 * k, { size: 10.5 * k, color: "#ffffff", w: 60 * k, align: "center", weight: 500 }));
  });
  return out;
}
const RINGS = [[RING.life, 0.36, "36%"], [RING.year, 0.94, "94%"], [RING.week, 0.43, "43%"]];
const hero = (x, y, size = 50) => [
  T("18,926", x, y, { size: size * k, weight: 600, color: "#ffffff", ls: -1.2 * k, effects: textShadow, name: "hero number" }),
  T("DAYS LEFT", x + 2 * k, y + size * 1.2 * k, { size: 10.5 * k, weight: 600, color: "#ffffff", ls: 2.4 * k, effects: textShadow, opacity: 0.92 }),
];
const quotePill = (x, y, w) => [
  R(x, y, w, 34 * k, { fill: "#000000", radius: 17 * k, name: "quote (island pill)" }),
  T("Rest  |  Reset  |  Restart  |  Refocus", x, y + 10 * k, { size: 11 * k, color: "#ffffff", w, align: "center", weight: 500 }),
];

// The three layouts (content only; the photo is the screen frame's own fill).
// White text never sits on the white clouds: it goes on the black bar, a glass panel, or the darker city.
const GX = W * 0.05, GY = H * 0.3, GW = W * 0.4, GH = H * 0.375;
const layouts = [
  // A: quote pill under the clock, island bar on the left, number over the city; widgets at the bottom
  [quotePill(W * 0.05, H * 0.292, W * 0.6), leftBar(H * 0.49, RINGS), hero(W * 0.07, H * 0.638, 44), overlay("bottom")],
  // B: everything on one frosted glass panel at the left; widgets at the bottom
  [
    R(GX, GY, GW, GH, { fill: "#0b122099", radius: 20 * k, effects: [{ type: "backgroundBlur", radius: 22, visible: true }], name: "glass panel" }),
    T("18,926", GX + 14 * k, GY + 14 * k, { size: 36 * k, weight: 600, color: "#ffffff", ls: -0.8 * k }),
    T("DAYS LEFT", GX + 15 * k, GY + 58 * k, { size: 9.5 * k, weight: 600, color: "#ffffff", ls: 2.2 * k, opacity: 0.85 }),
    R(GX + 14 * k, GY + 84 * k, GW - 28 * k, 1, { fill: "#ffffff33" }),
    T("2026", GX + 14 * k, GY + 96 * k, { size: 10 * k, color: "#ffffffcc", weight: 500 }), T("94%", GX + GW - 54 * k, GY + 96 * k, { size: 10 * k, color: "#ffffff", weight: 600, w: 40 * k, align: "right" }),
    R(GX + 14 * k, GY + 116 * k, GW - 28 * k, 6 * k, { fill: "#ffffff40", radius: 3 }), R(GX + 14 * k, GY + 116 * k, (GW - 28 * k) * 0.94, 6 * k, { fill: RING.year, radius: 3 }),
    T("This week", GX + 14 * k, GY + 138 * k, { size: 10 * k, color: "#ffffffcc", weight: 500 }),
    ...Array.from({ length: 7 }, (_, i) => R(GX + 14 * k + i * 19 * k, GY + 158 * k, 13 * k, 13 * k, { fill: i < 4 ? "#ffffff" : i === 4 ? RING.life : "#ffffff40", ellipse: true })),
    R(GX + 14 * k, GY + 188 * k, GW - 28 * k, 1, { fill: "#ffffff33" }),
    T("Rest. Reset. Restart. Refocus. As many times as you need to.", GX + 14 * k, GY + 200 * k, { size: 10.5 * k, color: "#ffffff", w: GW - 28 * k, lh: "145%", weight: 500 }),
    overlay("bottom"),
  ],
  // C: widgets under the clock, so the bar starts lower and the number sits over the city
  [leftBar(H * 0.555, RINGS), hero(W * 0.07, H * 0.745, 44), overlay("top")],
];

const PX = [80, 470, 860], PY = 190, bez = 7;
const script = [
  { command: "page.setBackground", params: { color: C.board } },
  // id 2 board with the three bezels (ids 3..5)
  { command: "node.create", params: { ...F("08 · Matched to your wallpaper", 0, 0, 1700, 1010, { fill: C.board }, PX.map((x) => R(x - bez, PY - bez, W + bez * 2, H + bez * 2, { fill: "#1c1c1f", radius: W * 0.14 + bez, effects: bezelShadow, name: "bezel" }))), select: false } },
  // ids 6..8: the screens; the photo becomes their fill
  ...PX.map((x, i) => ({ command: "node.create", params: { ...F(`Screen ${"ABC"[i]} (wallpaper PNG)`, x, PY, W, H, { fill: "#000000", radius: W * 0.14 }), parent: 2, select: false } })),
  ...[6, 7, 8].map((id) => ({ command: "image.place", params: { path: PHOTO, target: id, mode: "fill" } })),
  ...layouts.map((content, i) => ({ command: "node.create", params: { ...F("pieces + iOS overlay", 0, 0, W, H, {}, content), parent: 6 + i, select: false } })),
];

// Board furniture
const board = [
  T("Matched to your wallpaper", 60, 50, { size: 28, weight: 600, color: C.text }),
  T("Your photo keeps its subject clear: pieces stay on the left side, on a black bar, a glass panel or the darker city, and the rings take their colours from the picture.", 60, 92, { size: 15, color: C.muted, w: 1180, lh: "150%" }),
  ...[["A · Island bar", "Widgets at the bottom. Quote pill under the clock, rings on the left edge, number over the city."], ["B · Glass panel", "Widgets at the bottom. Number, year, week and quote together on one frosted panel."], ["C · Widgets under the clock", "Same pieces as A, rearranged to stay clear of the widgets."]].map(([t, s], i) => [
    T(t, PX[i] - 20, PY + H + 28, { size: 15, weight: 600, color: C.text, w: W + 40, align: "center" }), T(s, PX[i] - 30, PY + H + 52, { size: 12.5, color: C.muted, w: W + 60, align: "center", lh: "145%" }),
  ]),
  // settings panel
  R(1250, PY - bez, 390, 664, { fill: C.panel, stroke: C.border, radius: 20 }),
  T("Lock screen", 1274, PY + 16, { size: 16, weight: 600, color: C.text }),
  T("Widget row", 1274, PY + 58, { size: 12, color: C.muted, weight: 500 }),
  R(1274, PY + 80, 342, 34, { fill: C.field, stroke: C.border, radius: 10 }),
  ...["None", "Under clock", "Bottom"].map((t, i) => [i === 2 ? R(1277 + i * 112, PY + 83, 112, 28, { fill: "#ffffff", stroke: C.border2, radius: 8 }) : null, T(t, 1277 + i * 112, PY + 90, { size: 12, w: 112, align: "center", weight: i === 2 ? 600 : 500, color: i === 2 ? C.text : C.muted })]),
  T("Tells the editor which area to keep clear. Pieces snap out of it, and templates rearrange.", 1274, PY + 124, { size: 11.5, color: C.dim, w: 342, lh: "145%" }),
  R(1274, PY + 172, 342, 1, { fill: C.border }),
  T("Colours from your photo", 1274, PY + 188, { size: 12, color: C.muted, weight: 500 }),
  ...["#ff4b36", "#5aa2ff", "#ffffff", "#b4452c", "#1f3f7a", "#111113"].map((c, i) => [i === 0 ? R(1271 + i * 40, PY + 209, 32, 32, { stroke: C.accent, sw: 2, ellipse: true }) : null, R(1274 + i * 40, PY + 212, 26, 26, { fill: c, ellipse: true, stroke: C.border2 })]),
  T("Picked automatically when you upload. Used for rings, accents and highlights.", 1274, PY + 250, { size: 11.5, color: C.dim, w: 342, lh: "145%" }),
  R(1274, PY + 298, 342, 1, { fill: C.border }),
  T("Readability on a photo", 1274, PY + 314, { size: 12, color: C.muted, weight: 500 }),
  R(1274, PY + 336, 342, 34, { fill: C.field, stroke: C.border, radius: 10 }),
  ...["Soft shadow", "Glass panel", "Dim photo"].map((t, i) => [i === 0 ? R(1277 + i * 112, PY + 339, 112, 28, { fill: "#ffffff", stroke: C.border2, radius: 8 }) : null, T(t, 1277 + i * 112, PY + 346, { size: 12, w: 112, align: "center", weight: i === 0 ? 600 : 500, color: i === 0 ? C.text : C.muted })]),
  R(1274, PY + 392, 342, 1, { fill: C.border }),
  T("Why these positions", 1274, PY + 408, { size: 12, color: C.muted, weight: 500 }),
  ...["The figure and the building fill the right side, so nothing is placed there.", "The clouds are white, so white text never sits on them.", "It goes on the black bar, a glass panel, or the darker city instead.", "Bottom widget row position is my estimate; I will check it against a real screenshot."].map((t, i) => [R(1274, PY + 440 + i * 50, 6, 6, { fill: C.primary, ellipse: true }), T(t, 1290, PY + 433 + i * 50, { size: 12.5, color: C.text2, w: 326, lh: "145%" })]),
];
script.push(...board.flat(Infinity).filter(Boolean).map((n) => ({ command: "node.create", params: { ...n, parent: 2, select: false } })));

writeFileSync(process.argv[2], JSON.stringify(script));
console.log("steps", script.length);
