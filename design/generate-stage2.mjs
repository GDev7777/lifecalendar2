// Stage 2 design: new editor UX, themes, redesigned pieces, custom quotes.
// Run: node design/generate-stage2.mjs <out.json>, then
// figcraft-cli run <out.json> --out design/stage2-redesign.figcraft
import { writeFileSync } from "node:fs";

// ---------- editor chrome palette (light: soft grey page, white cards, black primary, blue accent) ----------
const C = {
  bg: "#f4f4f5", canvas: "#f4f4f5", panel: "#ffffff", panel2: "#f5f5f6", field: "#f5f5f6",
  border: "#ebebed", border2: "#dcdce0", text: "#111113", text2: "#3f3f46", muted: "#71717a", dim: "#a1a1aa",
  accent: "#3b6fd4", accent2: "#2f5fc0", accentSoft: "#e8f0fd", guide: "#ff4d8d", red: "#dc2626", green: "#22c55e",
  primary: "#111113", board: "#e6e6e8",
};
const UI = "Inter";

// ---------- primitives ----------
const T = (text, x, y, o = {}) => ({
  type: "text", x, y, text, name: o.name ?? String(text).slice(0, 28), ...(o.w ? { width: o.w } : {}),
  props: {
    fontFamily: o.family ?? UI, fontSize: o.size ?? 13, fontWeight: o.weight ?? 400, fill: o.color ?? C.text2,
    textAlign: o.align ?? "left", textAutoResize: o.w ? "height" : "widthAndHeight",
    ...(o.ls !== undefined ? { letterSpacing: o.ls } : {}), ...(o.lh ? { lineHeight: o.lh } : {}),
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
  },
});
const R = (x, y, w, h, o = {}) => ({
  type: o.ellipse ? "ellipse" : "rectangle", x, y, width: w, height: h, name: o.name ?? "rect",
  props: {
    ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }),
    ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: o.align ?? "inside" } : {}),
    ...(o.radius !== undefined && !o.ellipse ? { cornerRadius: o.radius } : {}),
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    ...(o.dashes ? { dashes: o.dashes } : {}),
    ...(o.arc ? o.arc : {}),
    ...(o.effects ? { effects: o.effects } : {}),
  },
});
const F = (name, x, y, w, h, o = {}, children = []) => ({
  type: "frame", x, y, width: w, height: h, name,
  props: {
    ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }),
    ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: "inside" } : {}),
    ...(o.radius !== undefined ? { cornerRadius: o.radius } : {}), clip: o.clip ?? true,
    ...(o.effects ? { effects: o.effects } : {}),
  },
  children: [children].flat(Infinity).filter(Boolean),
});
const lin = (stops, from = [0.5, 0], to = [0.5, 1]) => [{ type: "linearGradient", stops, from, to }];
const shadow = [{ type: "dropShadow", color: "#00000038", offset: [0, 24], radius: 60, visible: true }];
const softShadow = [{ type: "dropShadow", color: "#00000024", offset: [0, 8], radius: 24, visible: true }];

// ---------- wallpaper themes ----------
const THEMES = {
  midnight: { name: "Midnight", bg: ["#070b14", "#1b1436", "#2a1a4a"], text: "#ffffff", sub: "#ffffff99", accent: "#ff8a3d", dim: "#ffffff24", card: "#ffffff14" },
  aurora: { name: "Aurora", bg: ["#071018", "#0b1020"], text: "#ffffff", sub: "#ffffffa6", accent: "#5eead4", dim: "#ffffff26", card: "#ffffff16", blobs: [["#1dd3b0", 0.1, 0.18, 0.9], ["#7c3aed", 0.55, 0.42, 1.0], ["#f472b6", -0.2, 0.7, 0.8]] },
  ember: { name: "Ember", bg: ["#120806", "#3b160a", "#7a3414"], text: "#fff7ed", sub: "#fff7ed99", accent: "#ffb35c", dim: "#ffffff22", card: "#ffffff12" },
  mono: { name: "Mono", bg: ["#000000", "#0b0b0b"], text: "#ffffff", sub: "#ffffff80", accent: "#ffffff", dim: "#ffffff1f", card: "#ffffff10" },
  paper: { name: "Paper", bg: ["#f6f3ec", "#ebe5d8"], text: "#1c1a17", sub: "#1c1a1799", accent: "#d9480f", dim: "#1c1a171f", card: "#1c1a170d", light: true },
  forest: { name: "Forest", bg: ["#04120d", "#0d2b20", "#1c4a38"], text: "#f0fdf4", sub: "#f0fdf499", accent: "#a3e635", dim: "#ffffff22", card: "#ffffff12" },
  sunset: { name: "Sunset", bg: ["#ff9a62", "#f76b8a", "#6b4fd8"], text: "#ffffff", sub: "#ffffffcc", accent: "#fff3c4", dim: "#ffffff45", card: "#ffffff26" },
  photo: { name: "Your photo", bg: ["#cfc8b0", "#7d9450", "#3f5e2c"], text: "#ffffff", sub: "#ffffffcc", accent: "#ffd166", dim: "#ffffff40", card: "#00000033", scrim: true },
};
const PH = (W) => Math.round((W * 852) / 393);

function bgNodes(t, W) {
  const H = PH(W);
  const out = [R(0, 0, W, H, { fills: lin(t.bg), name: `bg ${t.name}` })];
  for (const [color, fx, fy, fs] of t.blobs ?? []) {
    out.push(R(W * fx, H * fy, W * fs, W * fs, { fill: color, ellipse: true, opacity: 0.55, effects: [{ type: "layerBlur", radius: W * 0.22, visible: true }], name: "aurora blob" }));
  }
  if (t.scrim) out.push(R(0, 0, W, H, { fill: "#000000", opacity: 0.28, name: "photo dim" }));
  return out;
}

// ---------- piece drawers: centred on (cx, cy), scaled by k (1 = 393pt-wide phone) ----------
const tc = (text, cx, y, k, size, color, o = {}) => T(text, cx - 170 * k, y, { size: size * k, color, w: 340 * k, align: "center", ...o });
const P = {
  hero: (cx, cy, k, t, num = "18,926", lab = "DAYS LEFT") => [
    tc(num, cx, cy - 40 * k, k, 60, t.text, { weight: 600, ls: -1.5 * k, name: "hero number" }),
    tc(lab, cx, cy + 34 * k, k, 11, t.sub, { weight: 500, ls: 2.4 * k }),
  ],
  ring: (cx, cy, k, t, frac = 0.36, mid = "36%", lab = "OF LIFE USED") => {
    const d = 112 * k;
    return [
      R(cx - d / 2, cy - d / 2 - 10 * k, d, d, { fill: t.dim, ellipse: true, arc: { arcInner: 0.86 } }),
      R(cx - d / 2, cy - d / 2 - 10 * k, d, d, { fill: t.accent, ellipse: true, arc: { arcStart: -90, arcSweep: 360 * frac, arcInner: 0.86 } }),
      tc(mid, cx, cy - 26 * k, k, 26, t.text, { weight: 600 }),
      tc(lab, cx, cy + 58 * k, k, 10, t.sub, { weight: 500, ls: 2 * k }),
    ];
  },
  bar: (cx, cy, k, t, frac = 0.94, left = "2026", right = "94%", w = 260) => [
    T(left, cx - (w / 2) * k, cy - 22 * k, { size: 12 * k, color: t.sub, weight: 500 }),
    T(right, cx + (w / 2 - 100) * k, cy - 22 * k, { size: 12 * k, color: t.text, weight: 600, w: 100 * k, align: "right" }),
    R(cx - (w / 2) * k, cy, w * k, 8 * k, { fill: t.dim, radius: 4 * k }),
    R(cx - (w / 2) * k, cy, w * k * frac, 8 * k, { fill: t.accent, radius: 4 * k }),
  ],
  squares: (cx, cy, k, t, o = {}) => {
    const cols = o.cols ?? 16, rows = o.rows ?? 5, s = (o.s ?? 15) * k, g = (o.g ?? 5) * k, lived = o.lived ?? 27;
    const w = cols * s + (cols - 1) * g, h = rows * s + (rows - 1) * g, out = [];
    for (let i = 0; i < cols * rows; i++) {
      const x = cx - w / 2 + (i % cols) * (s + g), y = cy - h / 2 + Math.floor(i / cols) * (s + g);
      out.push(R(x, y, s, s, { fill: i < lived ? t.text : i === lived ? t.accent : t.dim, radius: s * 0.28, ellipse: Boolean(o.round), name: "cell" }));
    }
    return out;
  },
  decades: (cx, cy, k, t) => {
    const out = [], bw = 24 * k, bh = 74 * k, g = 9 * k, w = 8 * bw + 7 * g;
    for (let i = 0; i < 8; i++) {
      const x = cx - w / 2 + i * (bw + g);
      out.push(R(x, cy - bh / 2, bw, bh, { fill: t.dim, radius: 6 * k }));
      const f = i < 2 ? 1 : i === 2 ? 0.7 : 0;
      if (f) out.push(R(x, cy - bh / 2 + bh * (1 - f), bw, bh * f, { fill: i === 2 ? t.accent : t.text, radius: 6 * k }));
    }
    return out;
  },
  graph: (cx, cy, k, t) => { // 53 weeks x 7 days, like a contribution graph
    const s = 5 * k, g = 1.5 * k, cols = 53, rows = 7, w = cols * s + (cols - 1) * g, h = rows * s + (rows - 1) * g, out = [];
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const i = c * 7 + r; if (i >= 365) break;
      out.push(R(cx - w / 2 + c * (s + g), cy - h / 2 + r * (s + g), s, s, { fill: i < 344 ? t.text : i === 344 ? t.accent : t.dim, radius: 1.2 * k, opacity: i < 344 ? 0.85 : 1, name: "day" }));
    }
    return out;
  },
  months: (cx, cy, k, t) => {
    const out = [], bw = 18 * k, bh = 46 * k, g = 6 * k, w = 12 * bw + 11 * g;
    for (let i = 0; i < 12; i++) {
      const x = cx - w / 2 + i * (bw + g);
      out.push(R(x, cy - bh / 2, bw, bh, { fill: i < 11 ? t.text : t.dim, radius: 5 * k, opacity: i < 11 ? 0.9 : 1 }));
      if (i === 11) out.push(R(x, cy - bh / 2 + bh * 0.65, bw, bh * 0.35, { fill: t.accent, radius: 5 * k }));
    }
    return out;
  },
  pills: (cx, cy, k, t) => {
    const out = [], pw = 38 * k, ph = 50 * k, g = 8 * k, w = 7 * pw + 6 * g, L = ["M", "T", "W", "T", "F", "S", "S"];
    L.forEach((l, i) => {
      const x = cx - w / 2 + i * (pw + g), today = i === 4, past = i < 4;
      out.push(R(x, cy - ph / 2, pw, ph, { fill: today ? t.accent : past ? t.card : "none", stroke: today || past ? undefined : t.dim, radius: 12 * k }));
      out.push(T(l, x, cy - 8 * k, { size: 13 * k, weight: 600, color: today ? (t.light ? "#ffffff" : "#111111") : past ? t.sub : t.text, w: pw, align: "center" }));
    });
    return out;
  },
  weekDots: (cx, cy, k, t) => {
    const out = [], d = 22 * k, g = 10 * k, w = 7 * d + 6 * g;
    for (let i = 0; i < 7; i++) out.push(R(cx - w / 2 + i * (d + g), cy - d / 2, d, d, { fill: i < 4 ? t.text : i === 4 ? t.accent : t.dim, ellipse: true }));
    return out;
  },
  today: (cx, cy, k, t, align = "center") => {
    const x = align === "left" ? cx : cx - 170 * k, o = align === "left" ? {} : { w: 340 * k, align: "center" };
    return [
      T("Friday", x, cy - 34 * k, { size: 44 * k, weight: 600, color: t.text, ls: -1 * k, ...o }),
      T("11 December  ·  day 345 of 365", x, cy + 24 * k, { size: 13 * k, color: t.sub, weight: 500, ...o }),
    ];
  },
  todayCompact: (cx, cy, k, t) => [
    tc("FRI 11 DEC", cx, cy - 12 * k, k, 13, t.text, { weight: 600, ls: 3 * k }),
    R(cx - 20 * k, cy + 12 * k, 40 * k, 2 * k, { fill: t.accent, radius: 1 }),
  ],
  countdown: (cx, cy, k, t) => [
    R(cx - 130 * k, cy - 40 * k, 260 * k, 80 * k, { fill: t.card, radius: 20 * k }),
    T("23", cx - 110 * k, cy - 26 * k, { size: 40 * k, weight: 600, color: t.accent }),
    T("days until", cx - 44 * k, cy - 20 * k, { size: 12 * k, color: t.sub, weight: 500 }),
    T("Japan trip", cx - 44 * k, cy - 2 * k, { size: 17 * k, color: t.text, weight: 600 }),
  ],
  countdownLine: (cx, cy, k, t) => [tc("23 days until Japan trip", cx, cy - 10 * k, k, 16, t.text, { weight: 500 })],
  quote: (cx, cy, k, t, text = "He who angers you conquers you.", author = "EPICTETUS", w = 300) => [
    T(text, cx - (w / 2) * k, cy - 24 * k, { size: 17 * k, color: t.text, w: w * k, align: "center", lh: "140%", weight: 500 }),
    T(author, cx - (w / 2) * k, cy + 34 * k, { size: 10 * k, color: t.sub, w: w * k, align: "center", ls: 2.2 * k, weight: 500 }),
  ],
  quoteCard: (cx, cy, k, t, text = "He who angers you conquers you.", author = "Epictetus") => [
    R(cx - 150 * k, cy - 44 * k, 300 * k, 88 * k, { fill: t.card, radius: 20 * k }),
    R(cx - 132 * k, cy - 24 * k, 3 * k, 48 * k, { fill: t.accent, radius: 2 }),
    T(text, cx - 118 * k, cy - 26 * k, { size: 15 * k, color: t.text, w: 250 * k, lh: "140%", weight: 500 }),
    T(`— ${author}`, cx - 118 * k, cy + 10 * k, { size: 11 * k, color: t.sub, w: 250 * k }),
  ],
  quoteMinimal: (cx, cy, k, t) => [
    T("“", cx - 150 * k, cy - 46 * k, { size: 48 * k, color: t.accent, weight: 600 }),
    T("He who angers you conquers you.", cx - 150 * k, cy - 6 * k, { size: 19 * k, color: t.text, w: 300 * k, lh: "135%", weight: 600 }),
  ],
  text: (cx, cy, k, t) => [tc("Make it count.", cx, cy - 16 * k, k, 26, t.text, { weight: 600, ls: -0.5 * k })],
  island: (cx, cy, k, t) => {
    const out = [R(cx - 28 * k, cy - 70 * k, 56 * k, 140 * k, { fill: t.light ? "#1c1a17" : "#000000", radius: 28 * k })];
    [["#f97316", 0.36], ["#4ade80", 0.94], ["#facc15", 0.43]].forEach(([c, f], i) => {
      const y = cy - 58 * k + i * 42 * k, d = 32 * k;
      out.push(R(cx - d / 2, y, d, d, { fill: "#ffffff26", ellipse: true, arc: { arcInner: 0.8 } }), R(cx - d / 2, y, d, d, { fill: c, ellipse: true, arc: { arcStart: -90, arcSweep: 360 * f, arcInner: 0.8 } }));
    });
    return out;
  },
};

// Careful areas, as fractions of the screen height, measured from a real iPhone lock screen (924 x 2000 screenshot):
// 1 date 9.2-12.8%, 2 clock 13.6-27.3%, 3 widget row 28.1-38.5%, bottom buttons 86.5-94.8% (x 10-28% and 72-90%).
const SAFE = { date: [0.092, 0.128], clock: [0.136, 0.273], widgets: [0.281, 0.385], buttons: [0.865, 0.948], start: 0.4 };
// iOS lock-screen overlay drawn by the editor only (never in the PNG).
function iosOverlay(W, t) {
  const H = PH(W), k = W / 393, c = t.light ? "#1c1a17" : "#ffffff", wf = t.light ? "#1c1a1714" : "#ffffff1f";
  const wy = H * SAFE.widgets[0] + 3 * k, wh = H * (SAFE.widgets[1] - SAFE.widgets[0]) - 6 * k;
  return [
    T("Fri 11 Dec", 0, H * 0.097, { size: 17 * k, color: c, w: W, align: "center", weight: 600, opacity: 0.85, name: "1 iOS date (overlay)" }),
    T("8:39", 0, H * 0.128, { size: 100 * k, color: c, w: W, align: "center", weight: 600, opacity: 0.9, name: "2 iOS clock (overlay)" }),
    R(W * 0.06, wy, W * 0.42, wh, { fill: wf, radius: 16 * k, name: "3 iOS widget (overlay)" }),
    R(W * 0.1, wy + wh * 0.3, wh * 0.4, wh * 0.4, { fill: c, ellipse: true, opacity: 0.5 }), R(W * 0.1 + wh * 0.55, wy + wh * 0.32, W * 0.16, 5 * k, { fill: c, radius: 3, opacity: 0.6 }), R(W * 0.1 + wh * 0.55, wy + wh * 0.56, W * 0.11, 4 * k, { fill: c, radius: 2, opacity: 0.35 }),
    R(W * 0.52, wy, W * 0.42, wh, { fill: wf, radius: 16 * k, name: "3 iOS widget (overlay)" }),
    R(W * 0.56, wy + wh * 0.3, W * 0.24, 5 * k, { fill: c, radius: 3, opacity: 0.6 }), R(W * 0.56, wy + wh * 0.56, W * 0.3, 4 * k, { fill: c, radius: 2, opacity: 0.35 }),
    R(W * 0.1, H * SAFE.buttons[0], W * 0.18, W * 0.18, { fill: "#00000059", ellipse: true, name: "flashlight (overlay)" }),
    R(W * 0.72, H * SAFE.buttons[0], W * 0.18, W * 0.18, { fill: "#00000059", ellipse: true, name: "camera (overlay)" }),
    R(W / 2 - 66 * k, H - 12 * k, 132 * k, 5 * k, { fill: c, radius: 3, opacity: 0.9 }),
  ];
}

// Full wallpapers (templates).
function wallpaper(t, layout, W) {
  // Every piece sits in the free band: below the widget row (38.5%) and above the bottom buttons (86.5%).
  const H = PH(W), k = W / 393, cx = W / 2;
  if (layout === "dashboard") return [
    P.hero(cx, H * 0.452, k, t),
    P.squares(cx, H * 0.584, k, t),
    T("2026", 22 * k, H * 0.655, { size: 12 * k, color: t.sub, weight: 500 }), T("94%", W - 82 * k, H * 0.655, { size: 12 * k, color: t.text, weight: 600, w: 60 * k, align: "right" }),
    P.graph(cx, H * 0.708, k, t),
    P.quote(cx, H * 0.788, k, t),
  ];
  if (layout === "minimal") return [P.hero(cx, H * 0.47, k, t, "18,926", "DAYS LEFT"), P.bar(cx, H * 0.59, k, t), P.quote(cx, H * 0.7, k, t, "Waste no more time arguing what a good man should be. Be one.", "MARCUS AURELIUS", 290)];
  if (layout === "week") return [
    P.today(28 * k, H * 0.455, k, t, "left"),
    P.pills(cx, H * 0.565, k, t),
    P.bar(cx, H * 0.66, k, t, 0.94, "Year", "21 days left", 337),
    P.countdown(cx, H * 0.76, k, t),
  ];
  if (layout === "island") {
    const bw = 62 * k, by = H * 0.43, bh = 250 * k, rings = [["#f97316", 0.36, "36%"], ["#4ade80", 0.94, "94%"], ["#facc15", 0.43, "43%"]];
    return [
      R(W - bw, by, bw + 30 * k, bh, { fill: t.light ? "#1c1a17" : "#000000", radius: 30 * k, name: "island bar" }),
      ...rings.map(([c, f, lab], i) => { const d = 40 * k, x = W - bw / 2 - d / 2, y = by + 24 * k + i * 76 * k; return [R(x, y, d, d, { fill: "#ffffff26", ellipse: true, arc: { arcInner: 0.82 } }), R(x, y, d, d, { fill: c, ellipse: true, arc: { arcStart: -90, arcSweep: 360 * f, arcInner: 0.82 } }), T(lab, x - 10 * k, y + d + 5 * k, { size: 11 * k, color: "#ffffff", w: d + 20 * k, align: "center" })]; }),
      P.today(28 * k, H * 0.455, k, t, "left"),
      T("Make it count.", 28 * k, H * 0.56, { size: 30 * k, weight: 600, color: t.text, w: 250 * k, lh: "115%", ls: -0.6 * k }),
      P.quoteCard(cx - 14 * k, H * 0.795, k * 0.92, t),
    ];
  }
  return [];
}
function phone(name, x, y, W, t, layout, o = {}) {
  const H = PH(W), bez = Math.max(4, Math.round(W * 0.02));
  return F(name, x, y, W + bez * 2, H + bez * 2, { fill: "#1c1c1f", radius: W * 0.14 + bez, effects: o.flat ? undefined : shadow }, [
    F("Screen (wallpaper PNG)", bez, bez, W, H, { fill: "#000000", radius: W * 0.14 }, [bgNodes(t, W), o.content ?? wallpaper(t, layout, W), o.overlay === false ? null : iosOverlay(W, t), o.extra]),
  ]);
}

// ---------- editor chrome components ----------
const lab = (t, x, y) => T(t, x, y, { size: 11, color: C.dim, weight: 600, ls: 0.8 });
const btn = (x, y, w, h, t, kind = "secondary", o = {}) => [
  R(x, y, w, h, { fill: kind === "primary" ? C.primary : kind === "ghost" ? "none" : "#ffffff", stroke: kind === "secondary" ? C.border2 : undefined, radius: o.radius ?? h / 2, name: `btn ${t}` }),
  T(t, x, y + (h - (o.size ?? 12.5) * 1.25) / 2, { size: o.size ?? 12.5, weight: kind === "primary" ? 600 : 500, color: kind === "primary" ? "#ffffff" : o.color ?? C.text, w, align: "center" }),
];
const chip = (x, y, w, t, on = false) => [
  R(x, y, w, 28, { fill: on ? C.accentSoft : C.panel2, stroke: on ? C.accent : C.border2, radius: 14 }),
  T(t, x, y + 6.5, { size: 12, weight: 600, color: on ? C.accent2 : C.text2, w, align: "center" }),
];
const tog = (x, y, on) => [R(x, y, 34, 20, { fill: on ? C.primary : C.border2, radius: 10 }), R(on ? x + 16 : x + 2, y + 2, 16, 16, { fill: "#ffffff", ellipse: true })];
const slider = (x, y, w, name, val, frac) => [
  T(name, x, y, { size: 12, color: C.muted, weight: 500 }), T(val, x + w - 60, y, { size: 12, color: C.text, w: 60, align: "right", weight: 500 }),
  R(x, y + 26, w, 4, { fill: C.border2, radius: 2 }), R(x, y + 26, w * frac, 4, { fill: C.primary, radius: 2 }), R(x + w * frac - 8, y + 20, 16, 16, { fill: "#ffffff", stroke: C.primary, sw: 2, ellipse: true }),
];
const seg = (x, y, w, opts, active, h = 32) => {
  const iw = (w - 6) / opts.length;
  return [R(x, y, w, h, { fill: C.field, stroke: C.border, radius: 10 }), ...opts.map((t, i) => [i === active ? R(x + 3 + i * iw, y + 3, iw, h - 6, { fill: "#ffffff", stroke: C.border2, radius: 8 }) : null, T(t, x + 3 + i * iw, y + (h - 15) / 2, { size: 12, w: iw, align: "center", weight: i === active ? 600 : 500, color: i === active ? C.text : C.muted })])];
};
const input = (x, y, w, value, o = {}) => [R(x, y, w, o.h ?? 34, { fill: C.field, stroke: o.focus ? C.accent : C.border, radius: 9 }), T(value, x + 11, y + ((o.h ?? 34) - 16) / 2, { size: 13, color: o.placeholder ? C.dim : C.text })];
const header = (x, y, title, sub, w = 1400) => [T(title, x, y, { size: 28, weight: 600, color: C.text }), T(sub, x, y + 42, { size: 15, color: C.muted, w, lh: "150%" })];
const MID = THEMES.midnight;
// A small design tile: a piece drawn on the theme background.
function tile(x, y, w, h, name, draw, o = {}) {
  const t = o.theme ?? MID;
  return [
    F(`tile ${name}`, x, y, w, h, { fills: lin(t.bg), radius: 12, stroke: o.active ? C.accent : C.border, sw: o.active ? 2 : 1 }, draw(w / 2, h / 2, o.k ?? 0.36, t)),
    o.label === false ? null : T(name, x, y + h + 6, { size: 11, color: o.active ? C.text : C.muted, w, align: "center", weight: o.active ? 600 : 400 }),
    o.badge ? [R(x + w - 34, y + 6, 28, 14, { fill: C.accent, radius: 7 }), T("NEW", x + w - 34, y + 8, { size: 8.5, weight: 700, color: "#ffffff", w: 28, align: "center" })] : null,
  ];
}

const frames = [];

// ================= 01 What changes =================
const AUDIT = [
  ["Auto snap is missing", "Only a manual 5% grid you must switch on.", "Smart guides, always on: pieces snap to the centre, the edges, each other and equal gaps, with pink guide lines. Hold Alt to move freely."],
  ["No undo", "One wrong drag and you rebuild by hand.", "Undo / redo (Ctrl+Z, buttons on iPhone) and Reset layout."],
  ["Pieces have one size", "Every design is a fixed size and colour.", "Resize by corner handle or Size slider. Colour: theme, white, accent or custom. Opacity."],
  ["Controls are far from the piece", "You pick a piece in a long list, then look at the phone.", "Tap a piece on the phone: an inspector shows its design (as pictures), size, colour, position, layer."],
  ["Preview hides the lock screen", "A grey band marked “iOS CLOCK” is all you get.", "Real lock-screen overlay with the careful areas: date, clock, your widget row, flashlight and camera. Pieces snap clear of them. Editor only, never in the PNG."],
  ["Themes look dated", "Four dark gradients, one white + orange style.", "8 themes that set background, text and accent together, incl. a light one and mesh gradients. Accent picker."],
  ["Quotes are fixed", "Built-in Stoic quotes only.", "My quotes: add your own, rotate daily, shuffle or pin one. Mix with the built-in set."],
  ["Few kinds of pieces", "Life, year, week, quote.", "New: Today (date), Countdown (days until your event), Text (your own words). Templates to start from."],
];
frames.push(F("01 · What changes", 0, 0, 1640, 760, { fill: C.board }, [
  header(60, 50, "Stage 2: what the editor is missing, and the fix", "An audit of the current /settings page. Each card: the problem today, then what the new design does."),
  ...AUDIT.map(([title, now, fix], i) => {
    const x = 60 + (i % 4) * 385, y = 170 + Math.floor(i / 4) * 280;
    return [
      R(x, y, 365, 260, { fill: C.panel, stroke: C.border, radius: 18 }),
      R(x + 20, y + 20, 28, 28, { fill: C.accentSoft, radius: 8 }), T(String(i + 1), x + 20, y + 26, { size: 13, weight: 700, color: C.accent2, w: 28, align: "center" }),
      T(title, x + 60, y + 24, { size: 16, weight: 600, color: C.text }),
      T("TODAY", x + 20, y + 68, { size: 10, weight: 600, color: C.dim, ls: 1.2 }), T(now, x + 20, y + 86, { size: 13, color: C.muted, w: 325, lh: "145%" }),
      T("NEW", x + 20, y + 136, { size: 10, weight: 600, color: C.accent2, ls: 1.2 }), T(fix, x + 20, y + 154, { size: 13, color: C.text2, w: 325, lh: "145%" }),
    ];
  }),
]));

// ================= 02 Desktop editor =================
function desktopEditor(fx, fy) {
  const W = 1440, H = 900, k = [];
  k.push(R(0, 0, W, 56, { fill: C.panel }), R(0, 56, W, 1, { fill: C.border }));
  k.push(R(16, 14, 28, 28, { fill: C.primary, radius: 8 }), T("◴", 16, 17, { size: 16, color: "#ffffff", w: 28, align: "center", weight: 700 }), T("Life Calendar", 54, 19, { size: 14, weight: 600, color: C.text }));
  k.push(btn(590, 12, 32, 32, "↶", "secondary", { size: 15 }), btn(626, 12, 32, 32, "↷", "secondary", { size: 15, color: C.dim }), R(670, 16, 1, 24, { fill: C.border2 }));
  k.push(chip(682, 14, 132, "⌖  Smart guides", true), chip(822, 14, 118, "◱  iOS overlay", true));
  k.push(R(W - 474, 25, 7, 7, { fill: C.green, ellipse: true }), T("Saved on this device", W - 460, 20, { size: 12, color: C.muted }));
  k.push(btn(W - 316, 12, 124, 32, "↓  Download PNG"), btn(W - 184, 12, 84, 32, "Share", "primary"), btn(W - 92, 12, 76, 32, "Log out", "ghost", { color: C.muted }));
  // rail
  k.push(R(0, 57, 64, H - 57, { fill: C.panel }), R(64, 57, 1, H - 57, { fill: C.border }));
  [["◐", "Themes"], ["▦", "Pieces"], ["▨", "Backdrop"], ["◧", "Glass"], ["❝", "Quotes"], ["☺", "You"]].forEach(([g, n], i) => {
    const y = 70 + i * 66, on = i === 1;
    if (on) k.push(R(6, y, 52, 56, { fill: C.primary, radius: 16 }));
    k.push(T(g, 0, y + 9, { size: 18, color: on ? "#ffffff" : C.muted, w: 64, align: "center" }), T(n, 0, y + 36, { size: 9.5, color: on ? "#ffffff" : C.muted, w: 64, align: "center", weight: 600 }));
  });
  // left panel: Pieces
  k.push(R(65, 57, 300, H - 57, { fill: "#ffffff" }), R(365, 57, 1, H - 57, { fill: C.border }));
  k.push(T("Pieces", 85, 76, { size: 16, weight: 600, color: C.text }), T("Tap a piece on the phone to edit it.", 85, 100, { size: 12, color: C.dim }));
  k.push(lab("ON YOUR WALLPAPER", 85, 134));
  [["Days left in life", "Hero", true, true], ["Life grid", "Squares", true, false], ["Year", "Graph", true, false], ["Quote", "Classic · My quotes", true, false], ["Week", "Pills", false, false]].forEach(([n, d, on, sel], i) => {
    const y = 156 + i * 46;
    k.push(R(77, y, 276, 40, { fill: sel ? "#ffffff" : C.panel2, stroke: sel ? C.accent : C.panel2, sw: sel ? 1.5 : 1, radius: 12 }));
    k.push(T("⋮⋮", 86, y + 11, { size: 12, color: C.dim }), T(n, 108, y + 5, { size: 12.5, weight: 600, color: on ? C.text : C.dim }), T(d, 108, y + 21, { size: 10.5, color: C.dim }), tog(307, y + 10, on));
  });
  k.push(lab("ADD A PIECE", 85, 402));
  k.push(tile(77, 424, 132, 92, "Today", P.today, { k: 0.3, badge: true }), tile(221, 424, 132, 92, "Countdown", P.countdown, { k: 0.4, badge: true }));
  k.push(tile(77, 548, 132, 92, "Your text", P.text, { k: 0.42, badge: true }), tile(221, 548, 132, 92, "Island bar", P.island, { k: 0.5 }));
  k.push(lab("START FROM A TEMPLATE", 85, 676));
  [["Dashboard", "dashboard"], ["Minimal", "minimal"], ["Week", "week"], ["Island", "island"]].forEach(([n, l], i) => {
    k.push(phone(`template ${n}`, 77 + i * 70, 698, 54, MID, l, { flat: true, overlay: false }), T(n, 71 + i * 70, 698 + PH(54) + 12, { size: 10, color: C.muted, w: 70, align: "center" }));
  });
  // canvas
  k.push(R(366, 57, 754, H - 57, { fill: C.canvas }));
  const pw = 300, px = 366 + (754 - pw) / 2, py = 118, ph = PH(pw), pk = pw / 393, pcx = px + pw / 2;
  const heroCy = py + ph * 0.452;
  k.push(phone("Phone preview", px - 6, py - 6, pw, MID, "dashboard"));
  // smart guide + selection (drawn over the phone, in frame coordinates)
  k.push(R(pcx - 0.5, py, 1, ph, { fill: C.guide, name: "smart guide: centre" }));
  k.push(R(pcx + 6, py + ph * 0.88, 64, 18, { fill: C.guide, radius: 5 }), T("Centred", pcx + 6, py + ph * 0.88 + 3, { size: 10, weight: 700, color: "#ffffff", w: 64, align: "center" }));
  const bx = pcx - 92, by = heroCy - 46 * pk - 4, bw = 184, bh = 96 * pk + 8;
  k.push(R(bx, by, bw, bh, { stroke: C.accent, sw: 1.5, radius: 4, name: "selection" }));
  for (const [hx, hy] of [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]) k.push(R(hx - 5, hy - 5, 10, 10, { fill: "#ffffff", stroke: C.accent, sw: 2, radius: 3, name: "resize handle" }));
  // gap marker to the grid below
  k.push(R(pcx + 100, by + bh, 1, 26, { fill: C.guide }), R(pcx + 106, by + bh + 5, 26, 16, { fill: C.guide, radius: 4 }), T("24", pcx + 106, by + bh + 7, { size: 9.5, weight: 700, color: "#fff", w: 26, align: "center" }));
  // floating toolbar
  const tx = pcx - 168, ty = by - 52;
  k.push(R(tx, ty, 336, 40, { fill: "#ffffff", stroke: C.border2, radius: 20, effects: softShadow, name: "piece toolbar" }));
  k.push(T("Hero  ▾", tx + 14, ty + 12, { size: 12.5, weight: 600, color: C.text }), R(tx + 76, ty + 8, 1, 24, { fill: C.border2 }));
  k.push(btn(tx + 86, ty + 6, 28, 28, "−", "ghost", { size: 15 }), T("100%", tx + 114, ty + 12, { size: 12, color: C.text, w: 44, align: "center", weight: 500 }), btn(tx + 158, ty + 6, 28, 28, "+", "ghost", { size: 15 }), R(tx + 194, ty + 8, 1, 24, { fill: C.border2 }));
  k.push(btn(tx + 202, ty + 6, 28, 28, "⤒", "ghost", { size: 14 }), btn(tx + 232, ty + 6, 28, 28, "⤓", "ghost", { size: 14 }), R(tx + 266, ty + 8, 1, 24, { fill: C.border2 }), btn(tx + 272, ty + 6, 28, 28, "⧉", "ghost", { size: 13 }), btn(tx + 302, ty + 6, 28, 28, "✕", "ghost", { size: 12, color: C.red }));
  k.push(T("Drag to move  ·  handles resize  ·  arrow keys nudge  ·  Ctrl+Z undo  ·  hold Alt to ignore guides", 366, py + ph + 26, { size: 11.5, color: C.dim, w: 754, align: "center" }));
  // inspector
  const ix = 1121, iw = 319, ip = 20, cw = iw - ip * 2;
  k.push(R(1120, 57, 1, H - 57, { fill: C.border }), R(ix, 57, iw, H - 57, { fill: "#ffffff" }));
  k.push(lab("SELECTED PIECE", ix + ip, 76), T("Days left in life", ix + ip, 96, { size: 16, weight: 600, color: C.text }), tog(ix + iw - ip - 34, 96, true));
  k.push(T("Design", ix + ip, 138, { size: 12, color: C.muted, weight: 500 }));
  const tw = (cw - 24) / 4;
  k.push(tile(ix + ip, 160, tw, 56, "Hero", P.hero, { k: 0.22, active: true }), tile(ix + ip + tw + 8, 160, tw, 56, "Ring", (cx, cy, kk, t) => P.ring(cx, cy + 4, kk, t, 0.36, "", ""), { k: 0.36 }), tile(ix + ip + (tw + 8) * 2, 160, tw, 56, "Bar", (cx, cy, kk, t) => P.bar(cx, cy - 2, kk, t, 0.36, "", "", 150), { k: 0.36 }), tile(ix + ip + (tw + 8) * 3, 160, tw, 56, "Island", P.island, { k: 0.32 }));
  k.push(slider(ix + ip, 256, cw, "Size", "100%", 0.4));
  k.push(T("Colour", ix + ip, 314, { size: 12, color: C.muted, weight: 500 }));
  [["#ffffff", true], ["#ff8a3d"], ["#a1a1aa"], ["#5eead4"], ["#fde68a"]].forEach(([c, on], i) => {
    const x = ix + ip + 3 + i * 38;
    if (on) k.push(R(x - 3, 333, 32, 32, { stroke: C.accent, sw: 2, ellipse: true }));
    k.push(R(x, 336, 26, 26, { fill: c, ellipse: true, stroke: C.border2 }));
  });
  k.push(R(ix + ip + 193, 336, 26, 26, { stroke: C.border2, ellipse: true, dashes: [3, 3] }), T("+", ix + ip + 193, 340, { size: 14, color: C.muted, w: 26, align: "center" }), T("Theme", ix + ip - 1, 368, { size: 9.5, color: C.dim, w: 34, align: "center" }));
  k.push(slider(ix + ip, 396, cw, "Opacity", "100%", 1));
  k.push(T("Position", ix + ip, 452, { size: 12, color: C.muted, weight: 500 }));
  k.push(input(ix + ip, 474, (cw - 10) / 2, "X   50%"), input(ix + ip + (cw + 10) / 2, 474, (cw - 10) / 2, "Y   45%"));
  ["⇤", "↔", "⇥", "⤒", "↕", "⤓"].forEach((g, i) => k.push(btn(ix + ip + i * ((cw - 25) / 6 + 5), 518, (cw - 25) / 6, 30, g, "secondary", { size: 13 })));
  k.push(T("Layer", ix + ip, 568, { size: 12, color: C.muted, weight: 500 }), btn(ix + ip, 590, (cw - 10) / 2, 32, "Bring forward"), btn(ix + ip + (cw + 10) / 2, 590, (cw - 10) / 2, 32, "Send back"));
  k.push(R(ix + ip, 644, cw, 1, { fill: C.border }), btn(ix + ip, 658, (cw - 10) / 2, 32, "Duplicate"), btn(ix + ip + (cw + 10) / 2, 658, (cw - 10) / 2, 32, "Remove", "secondary", { color: C.red }));
  k.push(R(ix + ip, 716, cw, 64, { fill: C.panel2, stroke: C.border, radius: 12 }), T("Nothing selected? This panel shows canvas options: guides, safe areas, screen size.", ix + ip + 12, 728, { size: 11.5, color: C.muted, w: cw - 24, lh: "145%" }));
  return F("02 · Desktop editor", fx, fy, W, H, { fill: C.bg, radius: 28, stroke: C.border2 }, k);
}
frames.push(desktopEditor(0, 860));

// ================= 03 Smart guides =================
function guidePhone(x, y, title, sub, extra) {
  const W = 230, H = PH(W);
  return [phone(title, x, y, W, MID, "none", { flat: true, content: [], extra: extra(W, H, W / 393) }), T(title, x, y + H + 26, { size: 15, weight: 600, color: C.text, w: W + 10, align: "center" }), T(sub, x - 30, y + H + 50, { size: 12.5, color: C.muted, w: W + 70, align: "center", lh: "145%" })];
}
const gl = (x, y, w, h) => R(x, y, w, h, { fill: C.guide });
const gchip = (x, y, t, w = 30) => [R(x, y, w, 16, { fill: C.guide, radius: 4 }), T(t, x, y + 2, { size: 9.5, weight: 700, color: "#fff", w, align: "center" })];
frames.push(F("03 · Smart guides (auto snap)", 0, 1860, 1640, 880, { fill: C.board }, [
  header(60, 50, "Auto snap: smart guides", "Always on while you drag. A piece snaps when it comes within a few pixels of a guide, and the pink line shows what it snapped to. The old 5% grid stays as an option."),
  guidePhone(90, 170, "Snap to centre", "Centre and edges of the screen, with a 6% margin.", (W, H, k) => [P.hero(W / 2, H * 0.490, k, MID), gl(W / 2 - 0.5, 0, 1, H), gchip(W / 2 + 6, H * 0.400, "Centre", 44), R(W / 2 - 62, H * 0.490 - 30, 124, 60, { stroke: C.accent, sw: 1.5, radius: 4 })]),
  guidePhone(480, 170, "Line up with other pieces", "Left, right, centre, top and bottom of every other piece.", (W, H, k) => [P.today(22 * k, H * 0.470, k, MID, "left"), T("Make it count.", 22 * k, H * 0.650, { size: 22 * k, weight: 600, color: "#fff" }), gl(22 * k - 0.5, H * 0.370, 1, H * 0.550), R(22 * k - 4, H * 0.650 - 4, 104, 26, { stroke: C.accent, sw: 1.5, radius: 4 })]),
  guidePhone(870, 170, "Equal gaps", "Matches the space between neighbours and shows the size.", (W, H, k) => [P.hero(W / 2, H * 0.440, k * 0.8, MID), P.bar(W / 2, H * 0.600, k, MID), P.pills(W / 2, H * 0.730, k * 0.85, MID), gl(W / 2 + 80, H * 0.485, 1, H * 0.215), gchip(W / 2 + 86, H * 0.515, "24"), gl(W / 2 + 80, H * 0.620, 1, H * 0.205), gchip(W / 2 + 86, H * 0.645, "24")]),
  guidePhone(1260, 170, "Careful areas", "1 date, 2 clock, 3 widget row, and the flashlight and camera buttons. Pieces snap clear of them.", (W, H, k) => [
    ...[["date", "1  Date"], ["clock", "2  Clock"], ["widgets", "3  Widgets"]].map(([id, t]) => [R(W * 0.04, H * SAFE[id][0], W * 0.92, H * (SAFE[id][1] - SAFE[id][0]), { fill: C.guide, opacity: 0.16, radius: 10 * k }), R(W * 0.04, H * SAFE[id][0], W * 0.92, H * (SAFE[id][1] - SAFE[id][0]), { stroke: C.guide, radius: 10 * k }), gchip(W * 0.06, H * SAFE[id][0] + 4, t, 62)]),
    R(W * 0.1 - 4, H * SAFE.buttons[0] - 4, W * 0.18 + 8, W * 0.18 + 8, { stroke: C.guide, ellipse: true, sw: 1.5 }), R(W * 0.72 - 4, H * SAFE.buttons[0] - 4, W * 0.18 + 8, W * 0.18 + 8, { stroke: C.guide, ellipse: true, sw: 1.5 }),
    gl(0, H * SAFE.start, W, 1), gchip(W - 104, H * SAFE.start + 5, "Pieces start here", 98),
    P.hero(W / 2, H * 0.49, k * 0.9, MID), R(W / 2 - 62, H * 0.49 - 30, 124, 58, { stroke: C.accent, sw: 1.5, radius: 4 }),
  ]),
  chip(60, 812, 150, "⌖  Smart guides", true), chip(220, 812, 130, "▦  5% grid", false), chip(360, 812, 144, "◱  Careful areas", true), chip(514, 812, 150, "▭  I use widgets", true),
  T("Alt: move freely   ·   Arrows: nudge 1   ·   Shift + arrow: 10   ·   Turn “I use widgets” off to free area 3", 684, 818, { size: 12.5, color: C.muted }),
]));

// ================= 04 Themes =================
function themesFrame(fx, fy) {
  const k = [header(60, 50, "Themes", "One tap sets the background, text colour and accent together, so every piece matches. You can still change the accent, the font, or use your own photo.")];
  const px = 60, py = 170;
  k.push(R(px, py, 372, 760, { fill: C.panel, stroke: C.border, radius: 18 }), T("Themes", px + 20, py + 20, { size: 16, weight: 600, color: C.text }));
  Object.entries(THEMES).forEach(([id, t], i) => {
    const x = px + 20 + (i % 4) * 85, y = py + 58 + Math.floor(i / 4) * 196, on = id === "aurora";
    k.push(phone(`theme ${t.name}`, x, y, 66, t, "minimal", { flat: true, overlay: false }));
    if (on) k.push(R(x - 3, y - 3, 66 + 14, PH(66) + 14, { stroke: C.accent, sw: 2, radius: 16 }));
    k.push(T(t.name, x - 6, y + PH(66) + 16, { size: 11, color: on ? C.text : C.muted, w: 86, align: "center", weight: on ? 600 : 400 }));
  });
  k.push(T("Accent", px + 20, py + 462, { size: 12, color: C.muted, weight: 500 }));
  ["#5eead4", "#ff8a3d", "#f472b6", "#a3e635", "#fde68a", "#93c5fd", "#ffffff"].forEach((c, i) => { const x = px + 23 + i * 40; if (i === 0) k.push(R(x - 3, py + 483, 32, 32, { stroke: C.accent, sw: 2, ellipse: true })); k.push(R(x, py + 486, 26, 26, { fill: c, ellipse: true, stroke: C.border2 })); });
  k.push(R(px + 303, py + 486, 26, 26, { stroke: C.border2, ellipse: true, dashes: [3, 3] }), T("+", px + 303, py + 490, { size: 14, color: C.muted, w: 26, align: "center" }));
  k.push(T("Font", px + 20, py + 536, { size: 12, color: C.muted, weight: 500 }), seg(px + 20, py + 558, 332, ["Geist", "Geist Mono", "Serif"], 0));
  k.push(T("Numbers", px + 20, py + 608, { size: 12, color: C.muted, weight: 500 }), seg(px + 20, py + 630, 332, ["Regular", "Bold"], 1));
  k.push(slider(px + 20, py + 684, 332, "Photo dim (photo theme)", "28%", 0.28));
  const big = [["aurora", "minimal"], ["midnight", "dashboard"], ["paper", "week"], ["sunset", "island"]];
  big.forEach(([id, l], i) => { const x = 500 + i * 282; k.push(phone(`${THEMES[id].name} · ${l}`, x, py, 250, THEMES[id], l), T(`${THEMES[id].name}  ·  ${l[0].toUpperCase() + l.slice(1)} template`, x, py + PH(250) + 30, { size: 13, color: C.text2, w: 262, align: "center", weight: 500 })); });
  k.push(T("These four are layouts made from the redesigned pieces. The lock-screen date, clock and buttons are the editor's overlay, not part of the PNG.", 500, py + PH(250) + 62, { size: 12.5, color: C.dim, w: 1100 }));
  return F("04 · Themes", fx, fy, 1640, 1000, { fill: C.board }, k);
}
frames.push(themesFrame(0, 2840));

// ================= 05 Pieces v2 =================
const GALLERY = [
  ["Days left in life", null, [["Hero", P.hero, 0.42], ["Ring", P.ring, 0.62], ["Bar", (cx, cy, k, t) => P.bar(cx, cy + 4, k, t, 0.36, "Life", "36%", 250), 0.52], ["Island", P.island, 0.6]]],
  ["Life grid", null, [["Squares", P.squares, 0.5], ["Dots", (cx, cy, k, t) => P.squares(cx, cy, k, t, { round: true }), 0.5], ["Decades", P.decades, 0.62], ["Island", P.island, 0.6]]],
  ["Year", null, [["Graph", P.graph, 0.44], ["Bar", P.bar, 0.52], ["Months", P.months, 0.55], ["Count", (cx, cy, k, t) => P.hero(cx, cy, k, t, "21", "DAYS LEFT THIS YEAR"), 0.42]]],
  ["Week", null, [["Pills", P.pills, 0.5], ["Dots", P.weekDots, 0.7], ["Count", (cx, cy, k, t) => P.hero(cx, cy, k, t, "4", "DAYS LEFT THIS WEEK"), 0.42]]],
  ["Today", "NEW", [["Big day", P.today, 0.5], ["Compact", P.todayCompact, 0.8]]],
  ["Countdown", "NEW", [["Card", P.countdown, 0.62], ["Line", P.countdownLine, 0.62]]],
  ["Quote", null, [["Classic", P.quote, 0.52], ["Card", P.quoteCard, 0.52], ["Minimal", (cx, cy, k, t) => P.quoteMinimal(cx, cy + 8 * k, k, t), 0.5], ["Island pill", (cx, cy, k) => [R(cx - 140 * k, cy - 22 * k, 280 * k, 44 * k, { fill: "#000000", radius: 22 * k }), T("“  He who angers you conquers you.", cx - 124 * k, cy - 9 * k, { size: 14 * k, color: "#fff" })], 0.56]]],
  ["Your text", "NEW", [["Headline", P.text, 0.62], ["Small caps", (cx, cy, k, t) => [tc("MEMENTO MORI", cx, cy - 8 * k, k, 14, t.text, { weight: 600, ls: 4 * k })], 0.7]]],
];
frames.push(F("05 · Pieces, redesigned", 0, 3940, 1640, 1180, { fill: C.board }, [
  header(60, 50, "Pieces, redesigned", "The pictures drawn on the wallpaper. One type scale, rounded shapes, and colours that come from the theme. Three new pieces. Every design is chosen from pictures like these, not from a text list."),
  ...GALLERY.map(([title, badge, designs], i) => {
    const x = 60 + (i % 2) * 770, y = 170 + Math.floor(i / 2) * 250;
    return [
      R(x, y, 750, 230, { fill: C.panel, stroke: C.border, radius: 18 }), T(title, x + 20, y + 18, { size: 15, weight: 600, color: C.text }),
      badge ? [R(x + 30 + title.length * 9 + 4, y + 19, 34, 17, { fill: C.accentSoft, radius: 5 }), T(badge, x + 30 + title.length * 9 + 4, y + 21, { size: 10, weight: 700, color: C.accent2, w: 34, align: "center" })] : null,
      ...designs.map(([n, d, kk], j) => tile(x + 20 + j * 180, y + 52, 168, 136, n, d, { k: kk })),
    ];
  }),
]));

// ================= 06 Quotes =================
function quotesFrame(fx, fy) {
  const k = [header(60, 50, "Your own quotes", "Write the quotes you want to see. They are saved with your layout, so the Shortcut's wallpaper link shows them too.")];
  const px = 60, py = 170, w = 420;
  k.push(R(px, py, w, 700, { fill: C.panel, stroke: C.border, radius: 18 }), T("Quotes", px + 20, py + 20, { size: 16, weight: 600, color: C.text }));
  k.push(T("Source", px + 20, py + 60, { size: 12, color: C.muted, weight: 500 }), seg(px + 20, py + 82, w - 40, ["Built-in", "My quotes", "Mix both"], 1));
  k.push(T("Show", px + 20, py + 134, { size: 12, color: C.muted, weight: 500 }), seg(px + 20, py + 156, w - 40, ["New one daily", "Shuffle", "Pin one"], 0));
  k.push(lab("MY QUOTES  ·  3 OF 20", px + 20, py + 214));
  [["The obstacle is the way.", "Ryan Holiday", false], ["Do it scared.", "", true], ["Small steps, every day.", "Me", false]].forEach(([q, a, today], i) => {
    const y = py + 236 + i * 74;
    k.push(R(px + 20, y, w - 40, 64, { fill: C.panel2, stroke: today ? C.accent : C.border, radius: 12 }));
    k.push(T("⋮⋮", px + 30, y + 23, { size: 12, color: C.dim }), T(q, px + 54, y + 13, { size: 13.5, weight: 500, color: C.text }), T(a ? `— ${a}` : "No author", px + 54, y + 36, { size: 11.5, color: C.dim }));
    if (today) k.push(R(px + w - 150, y + 12, 52, 17, { fill: C.accentSoft, radius: 5 }), T("TODAY", px + w - 150, y + 14, { size: 9.5, weight: 700, color: C.accent2, w: 52, align: "center" }));
    k.push(T("✎", px + w - 84, y + 21, { size: 14, color: C.muted }), T("✕", px + w - 52, y + 22, { size: 12, color: C.muted }));
  });
  const ay = py + 470;
  k.push(lab("ADD A QUOTE", px + 20, ay), R(px + 20, ay + 22, w - 40, 74, { fill: C.field, stroke: C.accent, radius: 12 }), T("Comparison is the thief of joy.", px + 32, ay + 34, { size: 13.5, color: C.text }), T("31 / 140", px + w - 92, ay + 72, { size: 10.5, color: C.dim, w: 60, align: "right" }));
  k.push(input(px + 20, ay + 106, w - 150, "Author (optional)", { placeholder: true }), btn(px + w - 120, ay + 106, 100, 34, "Add quote", "primary"));
  k.push(T("Up to 20 quotes, 140 characters each.", px + 20, ay + 156, { size: 11.5, color: C.dim, w: w - 40, lh: "145%" }));
  const qw = 290, qk = qw / 393;
  k.push(phone("Quote on the wallpaper", 560, py, qw, MID, "none", { content: [P.hero(qw / 2, PH(qw) * 0.48, qk, MID), P.quoteCard(qw / 2, PH(qw) * 0.66, qk * 0.95, MID, "Do it scared.", "you"), R(qw / 2 - 150 * qk * 0.95 - 5, PH(qw) * 0.66 - 44 * qk * 0.95 - 5, 300 * qk * 0.95 + 10, 88 * qk * 0.95 + 10, { stroke: C.accent, sw: 1.5, radius: 8 })] }));
  k.push(T("Double-click the quote on the phone to type straight into it.", 540, py + PH(qw) + 30, { size: 12.5, color: C.muted, w: 330, align: "center" }));
  const nx = 930;
  k.push(R(nx, py, 620, 330, { fill: C.panel, stroke: C.border, radius: 18 }), T("How it is stored", nx + 24, py + 22, { size: 15, weight: 600, color: C.text }));
  ["Your quotes are part of the layout, next to the pieces and the theme.", "Cloud link: saved in the cloud copy, so the link stays short. Recommended.", "Stateless link: the quotes travel inside the link, which makes it longer. Capped at 20 × 140 characters so the link still works.", "“New one daily” picks by day number, so the same quote shows all day and changes at your timezone's midnight."].forEach((s, i) => {
    k.push(R(nx + 24, py + 66 + i * 62, 6, 6, { fill: C.accent, ellipse: true }), T(s, nx + 42, py + 59 + i * 62, { size: 13, color: C.text2, w: 550, lh: "145%" }));
  });
  k.push(R(nx, py + 360, 620, 200, { fill: C.panel, stroke: C.border, radius: 18 }), T("Same idea for the new Text and Countdown pieces", nx + 24, py + 382, { size: 15, weight: 600, color: C.text }));
  k.push(T("Text: your own words (up to 60 characters), any size and colour.\nCountdown: a name and a date. Shows days until it, then “today”, then counts days since.", nx + 24, py + 416, { size: 13, color: C.text2, w: 570, lh: "150%" }));
  k.push(input(nx + 24, py + 500, 250, "Japan trip"), input(nx + 284, py + 500, 160, "2027-01-03"), btn(nx + 454, py + 500, 142, 34, "Add countdown", "primary"));
  return F("06 · Your own quotes", fx, fy, 1640, 920, { fill: C.board }, k);
}
frames.push(quotesFrame(0, 5220));

// ================= 07 Mobile =================
function mobile(name, fx, fy, sheetTop, sheet, o = {}) {
  const W = 390, H = 844, k = [];
  k.push(T("9:41", 28, 14, { size: 14, weight: 600, color: C.text }));
  k.push(btn(14, 48, 34, 34, "↶", "secondary", { size: 15 }), btn(52, 48, 34, 34, "↷", "secondary", { size: 15, color: C.dim }), T("Life Calendar", 0, 56, { size: 15, weight: 600, color: C.text, w: W, align: "center" }), btn(W - 86, 48, 72, 34, "Share", "primary"));
  const pw = o.pw ?? 200, ph = PH(pw), py = 100;
  k.push(phone("Phone preview", (W - pw) / 2 - 4, py - 4, pw, o.theme ?? MID, o.layout ?? "dashboard", { flat: true }));
  if (o.select) {
    const pk = pw / 393, cy = py + ph * 0.452;
    k.push(R(W / 2 - 0.5, py, 1, ph, { fill: C.guide }), R(W / 2 - 62, cy - 46 * pk - 3, 124, 96 * pk + 6, { stroke: C.accent, sw: 1.5, radius: 4 }));
    for (const [hx, hy] of [[W / 2 - 62, cy - 46 * pk - 3], [W / 2 + 62, cy + 50 * pk + 3]]) k.push(R(hx - 5, hy - 5, 10, 10, { fill: "#ffffff", stroke: C.accent, sw: 2, radius: 3 }));
  }
  k.push(R(0, sheetTop, W, H - sheetTop - 40, { fill: C.panel, stroke: C.border, radius: 22 }), R(W / 2 - 18, sheetTop + 8, 36, 4, { fill: C.border2, radius: 2 }));
  k.push(F("sheet content", 0, sheetTop + 20, W, H - sheetTop - 86, {}, sheet(16, 4, W - 32)));
  k.push(R(0, H - 66, W, 66, { fill: "#ffffff" }), R(0, H - 66, W, 1, { fill: C.border }));
  [["◐", "Themes"], ["▦", "Pieces"], ["▨", "Backdrop"], ["❝", "Quotes"], ["⋯", "More"]].forEach(([g, n], i) => {
    const x = i * (W / 5), on = i === (o.tab ?? 1);
    k.push(T(g, x, H - 56, { size: 17, color: on ? C.primary : C.dim, w: W / 5, align: "center" }), T(n, x, H - 32, { size: 10, color: on ? C.primary : C.dim, w: W / 5, align: "center", weight: 600 }));
  });
  k.push(R(W / 2 - 67, H - 8, 134, 5, { fill: C.primary, radius: 3 }));
  return F(name, fx, fy, W, H, { fill: C.bg, radius: 40, stroke: C.border2 }, k);
}
frames.push(F("07 · iPhone editor", 0, 6240, 1740, 1080, { fill: C.board }, [
  header(60, 50, "On iPhone", "The phone preview stays on top. Tap a piece and its inspector slides up; the bottom bar switches between Themes, Pieces, Backdrop, Quotes and More (Glass, You, Share, Log out)."),
  mobile("iPhone · piece selected", 60, 170, 560, (x, y, w) => [
    T("Days left in life", x, y, { size: 15, weight: 600, color: C.text }), tog(x + w - 34, y, true),
    tile(x, y + 34, 80, 54, "Hero", P.hero, { k: 0.2, active: true }), tile(x + 90, y + 34, 80, 54, "Ring", (cx, cy, kk, t) => P.ring(cx, cy + 4, kk, t, 0.36, "", ""), { k: 0.34 }), tile(x + 180, y + 34, 80, 54, "Bar", (cx, cy, kk, t) => P.bar(cx, cy - 2, kk, t, 0.36, "", "", 150), { k: 0.4 }), tile(x + 270, y + 34, 80, 54, "Island", P.island, { k: 0.3 }),
    slider(x, y + 120, w, "Size", "100%", 0.4),
  ], { select: true }),
  mobile("iPhone · Themes", 480, 170, 470, (x, y) => [
    T("Themes", x, y, { size: 15, weight: 600, color: C.text }),
    ...["aurora", "midnight", "paper", "sunset", "mono"].map((id, i) => [phone(`theme ${id}`, x + i * 74, y + 32, 58, THEMES[id], "minimal", { flat: true, overlay: false }), i === 0 ? R(x - 3, y + 29, 72, PH(58) + 14, { stroke: C.accent, sw: 2, radius: 14 }) : null, T(THEMES[id].name, x + i * 74 - 6, y + 32 + PH(58) + 16, { size: 10, color: i === 0 ? C.text : C.muted, w: 78, align: "center" })]),
    T("Accent", x, y + 200, { size: 12, color: C.muted, weight: 500 }),
    ...["#5eead4", "#ff8a3d", "#f472b6", "#a3e635", "#fde68a", "#93c5fd", "#ffffff"].map((c, i) => R(x + 3 + i * 40, y + 222, 26, 26, { fill: c, ellipse: true, stroke: C.border2 })),
  ], { tab: 0, theme: THEMES.aurora, layout: "minimal", pw: 150 }),
  mobile("iPhone · Quotes", 900, 170, 380, (x, y, w) => [
    T("Quotes", x, y, { size: 15, weight: 600, color: C.text }), seg(x, y + 30, w, ["Built-in", "My quotes", "Mix both"], 1),
    ...[["The obstacle is the way.", "Ryan Holiday"], ["Do it scared.", "No author"]].map(([q, a], i) => [R(x, y + 76 + i * 64, w, 56, { fill: C.panel2, stroke: i === 1 ? C.accent : C.border, radius: 12 }), T(q, x + 14, y + 86 + i * 64, { size: 13, weight: 500, color: C.text }), T(a, x + 14, y + 106 + i * 64, { size: 11, color: C.dim }), T("✕", x + w - 26, y + 96 + i * 64, { size: 12, color: C.muted })]),
    R(x, y + 208, w, 44, { fill: C.field, stroke: C.accent, radius: 12 }), T("Write a quote…", x + 14, y + 221, { size: 13, color: C.dim }), btn(x + w - 70, y + 214, 62, 32, "Add", "primary"),
    seg(x, y + 266, w, ["New one daily", "Shuffle", "Pin one"], 0),
  ], { tab: 3, pw: 110 }),
  mobile("iPhone · Pieces", 1320, 170, 440, (x, y, w) => [
    T("Pieces", x, y, { size: 15, weight: 600, color: C.text }), T("+ Add", x + w - 50, y + 2, { size: 13, weight: 600, color: C.accent2 }),
    ...[["Days left in life", "Hero", true], ["Life grid", "Squares", true], ["Year", "Graph", true], ["Quote", "Card · My quotes", true], ["Week", "Pills", false]].map(([n, d, on], i) => [R(x, y + 32 + i * 52, w, 46, { fill: C.panel2, stroke: C.border, radius: 12 }), T("⋮⋮", x + 10, y + 46 + i * 52, { size: 12, color: C.dim }), T(n, x + 34, y + 39 + i * 52, { size: 13, weight: 600, color: on ? C.text : C.dim }), T(d, x + 34, y + 57 + i * 52, { size: 10.5, color: C.dim }), tog(x + w - 46, y + 45 + i * 52, on)]),
  ], { tab: 1, pw: 140 }),
]));

const script = [
  { command: "page.setBackground", params: { color: C.board } },
  ...frames.map((f) => ({ command: "node.create", params: { ...f, select: false } })),
];
writeFileSync(process.argv[2], JSON.stringify(script));
console.log("frames", frames.length);
