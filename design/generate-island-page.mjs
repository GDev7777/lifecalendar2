// Builds a FigCraft script that adds the "Island bar" designs page to design/settings-redesign.figcraft.
// Run: node design/generate-island-page.mjs <out.json>, then
// figcraft-cli run <out.json> --in design/settings-redesign.figcraft --out design/settings-redesign.figcraft --in-place
import { writeFileSync } from "node:fs";

const C = {
  bg: "#0a0a0a", panel: "#141414", panel2: "#1a1a1a", field: "#0f0f0f", border: "#262626", border2: "#333333",
  text: "#f5f5f5", text2: "#d4d4d4", muted: "#8a8a8a", dim: "#5c5c5c",
  accent: "#f97316", accent2: "#fb923c", accentSoft: "#2a160a",
};
// Ring colours per calendar: life orange, year green, week yellow.
const RING = { life: "#f97316", year: "#4ade80", week: "#facc15" };
const UI = "Inter", WP = "Geist";
const PW = 393, PH = 852; // phone at 1/3 of 1179 × 2556

// ---------- primitives ----------
const T = (text, x, y, o = {}) => ({
  type: "text", x, y, text, name: o.name ?? text.slice(0, 28), ...(o.w ? { width: o.w } : {}),
  props: {
    fontFamily: o.family ?? UI, fontSize: o.size ?? 13, fontWeight: o.weight ?? 400, fill: o.color ?? C.text2,
    textAlign: o.align ?? "left", textAutoResize: o.w ? "height" : "widthAndHeight",
    ...(o.ls !== undefined ? { letterSpacing: o.ls } : {}), ...(o.lh ? { lineHeight: o.lh } : {}),
    ...(o.case ? { textCase: o.case } : {}),
  },
});
const R = (x, y, w, h, o = {}) => ({
  type: o.ellipse ? "ellipse" : "rectangle", x, y, width: w, height: h, name: o.name ?? "rect",
  props: {
    ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }),
    ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: "inside" } : {}),
    ...(o.radius !== undefined && !o.ellipse ? { cornerRadius: o.radius } : {}),
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    ...(o.arc ? o.arc : {}),
    ...(o.effects ? { effects: o.effects } : {}),
  },
});
const V = (path, o = {}) => ({
  type: "vector", x: 0, y: 0, path, closed: true, name: o.name ?? "vector",
  props: {
    ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }),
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
const grad = (a, b, c) => [{ type: "linearGradient", stops: c ? [a, b, c] : [a, b], from: [0.2, 0], to: [0.8, 1] }];
const shadow = [{ type: "dropShadow", color: "#00000099", offset: [0, 24], radius: 60, visible: true }];

// ---------- island pieces ----------
const BAR = {
  black: { fill: "#000000", label: "#ffffff", track: "#ffffff26", iconColor: "#ffffff" },
  glass: { fill: "#ffffff2e", label: "#ffffff", track: "#ffffff30", iconColor: "#ffffff" },
  // Same recipe as the Filter layer's glass: blurred background copy + white tint + noise tile.
  glassNoise: { fill: "#ffffff2e", label: "#ffffff", track: "#ffffff30", iconColor: "#ffffff" },
  light: { fill: "#f4f4f4", label: "#111111", track: "#00000018", iconColor: "#111111" },
};
function icon(kind, cx, cy, s, color) {
  if (kind === "life") { // hourglass
    const w = s * 0.5, h = s * 0.62;
    return V(`M ${cx - w / 2} ${cy - h / 2} L ${cx + w / 2} ${cy - h / 2} L ${cx} ${cy} Z M ${cx} ${cy} L ${cx + w / 2} ${cy + h / 2} L ${cx - w / 2} ${cy + h / 2} Z`, { fill: color, name: "icon life" });
  }
  if (kind === "year") { // sun
    const out = [R(cx - s * 0.17, cy - s * 0.17, s * 0.34, s * 0.34, { fill: color, ellipse: true, name: "icon year" })];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, rr = s * 0.31;
      out.push(R(cx + Math.cos(a) * rr - s * 0.04, cy + Math.sin(a) * rr - s * 0.04, s * 0.08, s * 0.08, { fill: color, ellipse: true }));
    }
    return out;
  }
  // week: 7 day dots, 3 used
  const out = [], d = s * 0.11, gap = s * 0.06, total = 4 * d + 3 * gap;
  for (let i = 0; i < 7; i++) {
    const row = i < 4 ? 0 : 1, col = i < 4 ? i : i - 4, rowW = row === 0 ? total : 3 * d + 2 * gap;
    out.push(R(cx - rowW / 2 + col * (d + gap), cy - d - gap / 2 + row * (d + gap), d, d, { fill: color, ellipse: true, opacity: i < 3 ? 1 : 0.35, name: i ? "dot" : "icon week" }));
  }
  return out;
}
function ring(kind, cx, cy, d, frac, style, o = {}) {
  const st = BAR[style];
  const out = [
    R(cx - d / 2, cy - d / 2, d, d, { fill: st.track, ellipse: true, arc: { arcInner: 0.82 }, name: `ring track ${kind}` }),
    R(cx - d / 2, cy - d / 2, d, d, { fill: RING[kind], ellipse: true, arc: { arcStart: -90, arcSweep: 360 * frac, arcInner: 0.82 }, name: `ring ${kind}` }),
    icon(kind, cx, cy, d * 0.62, st.iconColor),
  ];
  if (o.label) out.push(T(o.label, cx - 40, cy + d / 2 + 5, { size: o.labelSize ?? 12, color: st.label, w: 80, align: "center", family: WP }));
  if (o.side) out.push(T(o.side, cx + d / 2 + 7, cy - 8, { size: o.labelSize ?? 13, color: st.label, family: WP }));
  return out;
}
const VALUES = {
  pct: { life: ["36%", 0.36], year: ["94%", 0.94], week: ["43%", 0.43] },
  days: { life: ["18,642d", 0.36], year: ["21d", 0.94], week: ["4d", 0.43] },
  icon: { life: ["", 0.36], year: ["", 0.94], week: ["", 0.43] },
};

const BLUR = { type: "backgroundBlur", radius: 40, visible: true };
const NOISE = { type: "noise", mode: "mono", density: 0.6, size: 0.45, opacity: 0.22, visible: true };
function barEffects(style) {
  if (style === "glass") return [BLUR];
  if (style === "glassNoise") return [BLUR, NOISE];
  return undefined;
}
// Busy, photo-like background so the blur reads (blur does nothing on a flat colour).
function blobs(W, H) {
  return [
    R(W * 0.45, H * 0.28, W * 0.7, W * 0.7, { fill: "#1d4ed8", ellipse: true, opacity: 0.9 }),
    R(W * 0.62, H * 0.5, W * 0.5, W * 0.5, { fill: "#facc15", ellipse: true, opacity: 0.85 }),
    R(W * 0.55, H * 0.66, W * 0.45, W * 0.45, { fill: "#ec4899", ellipse: true, opacity: 0.85 }),
    R(-W * 0.2, H * 0.4, W * 0.55, W * 0.55, { fill: "#10b981", ellipse: true, opacity: 0.8 }),
    R(W * 0.85, H * 0.36, W * 0.05, H * 0.36, { fill: "#ffffff", opacity: 0.9, radius: 4 }),
    R(W * 0.93, H * 0.32, W * 0.04, H * 0.42, { fill: "#111827", opacity: 0.9, radius: 3 }),
  ];
}

// Edge bar with concave flares where it meets the screen edge. a = along the edge, d = depth into the screen.
function edgeBarPath(side, a0, a1, depth, flare, W, H) {
  const R0 = depth / 2, k = 0.5523;
  const map = { right: (a, d) => [W - d, a], left: (a, d) => [d, a], bottom: (a, d) => [a, H - d], top: (a, d) => [a, d] }[side];
  const p = (a, d) => map(a, d).map((n) => +n.toFixed(2)).join(" ");
  return [
    `M ${p(a0 - flare, 0)}`, `Q ${p(a0, 0)} ${p(a0, flare)}`,
    `L ${p(a0, depth - R0)}`, `C ${p(a0, depth - R0 + R0 * k)} ${p(a0 + R0 - R0 * k, depth)} ${p(a0 + R0, depth)}`,
    `L ${p(a1 - R0, depth)}`, `C ${p(a1 - R0 + R0 * k, depth)} ${p(a1, depth - R0 + R0 * k)} ${p(a1, depth - R0)}`,
    `L ${p(a1, flare)}`, `Q ${p(a1, 0)} ${p(a1 + flare, 0)}`, "Z",
  ].join(" ");
}
function edgeBar(side, center, items, style, label, W = PW, H = PH, o = {}) {
  const depth = o.depth ?? 64, step = o.step ?? 78, flare = 22, len = items.length * step + 18;
  const a0 = center - len / 2, a1 = center + len / 2;
  const st = BAR[style];
  const out = [V(edgeBarPath(side, a0, a1, depth, flare, W, H), { fill: st.fill, name: `island bar ${side}`, effects: barEffects(style) })];
  items.forEach((kind, i) => {
    const a = a0 + 9 + step * i + step / 2;
    const dd = depth / 2, shift = label && label !== "icon" ? 8 : 0;
    const [cx, cy] = side === "right" ? [W - dd, a - shift] : side === "left" ? [dd, a - shift] : side === "bottom" ? [a, H - dd - shift] : [a, dd];
    const [lab, frac] = VALUES[label || "icon"][kind];
    out.push(ring(kind, cx, cy, o.ring ?? 40, frac, style, { label: lab }));
  });
  return out;
}
function topIsland(cy, items, style, label, W = PW) {
  const st = BAR[style], w = 300, h = 54, x = (W - w) / 2;
  const out = [R(x, cy - h / 2, w, h, { fill: st.fill, radius: h / 2, name: "island pill top" })];
  items.forEach((kind, i) => {
    const cx = x + 32 + i * 96;
    const [lab, frac] = VALUES[label][kind];
    out.push(ring(kind, cx, cy, 34, frac, style, { side: lab }));
  });
  return out;
}

// ---------- phone ----------
function clockZone(W = PW, H = PH, dark = false) {
  const c = dark ? "#000000a0" : "#ffffffd0";
  return [
    T("Thu 11 Dec", 0, H * 0.06, { size: 15, color: c, w: W, align: "center", weight: 500 }),
    T("9:41", 0, H * 0.075, { size: 78, color: c, w: W, align: "center", weight: 600, name: "iOS clock (system)" }),
  ];
}
function phone(name, x, y, bg, content, o = {}) {
  const bez = 8;
  return F(name, x, y, PW + bez * 2, PH + bez * 2, { fill: "#1f1f1f", radius: 62, effects: shadow }, [
    F("Screen (wallpaper PNG)", bez, bez, PW, PH, { fills: bg, radius: 54 }, [content, clockZone(PW, PH, o.darkClock)]),
  ]);
}
const BG = {
  aurora: grad("#ff6a3d", "#f7a6c4", "#b9c6ff"),
  ember: grad("#140805", "#6a2e14"),
  night: grad("#070b14", "#24183a"),
  forest: grad("#06140f", "#1c4a38"),
  slate: grad("#0c1016", "#3a4658"),
  mist: grad("#e9e6ff", "#ffd9c7", "#f3f3f3"),
};
const big = (n, sub, x, y, color = "#ffffff", w = 260, align = "left") => [
  T(n, x, y, { size: 54, color, family: WP, w, align }),
  T(sub, x, y + 64, { size: 15, color: color + "b3", family: WP, w, align }),
];

// ---------- frames ----------
const frames = [];
const header = (x, y, title, sub) => [
  T(title, x, y, { size: 28, weight: 600, color: C.text }),
  T(sub, x, y + 42, { size: 15, color: C.muted, w: 1400, lh: "150%" }),
];
// Row 1: placements
const placements = [
  ["Right edge · Black · %", BG.aurora, [edgeBar("right", PH * 0.52, ["life", "year", "week"], "black", "pct"), big("18,642", "days left in life", 28, PH * 0.6)]],
  ["Left edge · Glass + noise · days left", BG.night, [blobs(PW, PH), edgeBar("left", PH * 0.55, ["life", "year", "week"], "glassNoise", "days"), big("21", "days left this year", 110, PH * 0.66, "#ffffff", 250, "right")]],
  ["Top island · Black · %", BG.ember, [topIsland(PH * 0.3, ["life", "year", "week"], "black", "pct"), T("“Well begun is half done.”", 30, PH * 0.78, { size: 16, color: "#ffffffaa", family: WP, w: PW - 60, align: "center" })]],
  ["Bottom dock · Light · days left", BG.slate, [edgeBar("bottom", PW / 2, ["life", "year", "week"], "light", "days", PW, PH, { depth: 84, step: 82 }), big("4", "days left this week", 28, PH * 0.42)]],
];
frames.push(F("Island bar · Placements", 0, 0, 2000, 1120, { fill: "#050505" }, [
  header(60, 50, "Island bar: where it sits", "One bar holds the rings of the pieces set to the Island design. It is drawn into the wallpaper PNG your Shortcut pulls, so on the phone it is a picture: nothing to tap. Pick an edge in the editor and drag along it there to move it."),
  ...placements.map(([n, bg, content], i) => [
    phone(n, 60 + i * 480, 160, bg, content),
    T(n, 60 + i * 480, 160 + PH + 30, { size: 15, weight: 500, color: C.text2, w: PW + 16, align: "center" }),
  ]),
]));

// Row 2: bar styles & labels (crops)
const crop = (name, x, y, bg, style, label) => F(name, x, y, 220, 380, { fills: bg, radius: 24 }, [
  edgeBar("right", 190, ["life", "year", "week"], style, label, 220, 380),
]);
const cropNames = ["Black · %", "Black · days left", "Glass · %", "Glass · icon only", "Light · days left", "Light · icon only"];
frames.push(F("Island bar · Styles and labels", 0, 1220, 2000, 640, { fill: "#050505" }, [
  header(60, 50, "Bar style × label", "Style: Black, Glass (frosted), Light. Label under each ring: % used, days left, or icon only."),
  crop(cropNames[0], 60, 170, BG.aurora, "black", "pct"),
  crop(cropNames[1], 320, 170, BG.ember, "black", "days"),
  crop(cropNames[2], 580, 170, BG.night, "glass", "pct"),
  crop(cropNames[3], 840, 170, BG.forest, "glass", "icon"),
  crop(cropNames[4], 1100, 170, BG.mist, "light", "days"),
  crop(cropNames[5], 1360, 170, BG.slate, "light", "icon"),
  ...cropNames.map((t, i) => T(t, 60 + i * 260, 566, { size: 14, color: C.text2, w: 220, align: "center" })),
]));

// Row 3: per-piece island designs
function pieceCard(x, y, title, sub, content) {
  return [
    R(x, y, 300, 300, { fill: C.panel, stroke: C.border, radius: 18 }),
    F("art", x + 14, y + 14, 272, 196, { fills: BG.night, radius: 12 }, content),
    T(title, x + 18, y + 226, { size: 15, weight: 600, color: C.text }),
    T(sub, x + 18, y + 248, { size: 12.5, color: C.muted, w: 264, lh: "145%" }),
  ];
}
function meter(cx, top, segs, filled, color, style, h = 150) {
  const st = BAR[style], out = [], w = 10, gap = 4, sh = (h - gap * (segs - 1)) / segs;
  for (let i = 0; i < segs; i++) out.push(R(cx - w / 2, top + i * (sh + gap), w, sh, { fill: i < filled ? color : st.track, radius: 3, opacity: i === filled - 1 && segs === 12 ? 0.55 : 1 }));
  return out;
}
const pill = (x, y, w, h, style) => R(x, y, w, h, { fill: BAR[style].fill, radius: Math.min(w, h) / 2 });
frames.push(F("Island bar · Per-piece designs", 0, 1960, 2000, 820, { fill: "#050505" }, [
  header(60, 50, "Island design for each piece", "Every piece gets an Island design next to its current three. Counts become rings; grids become segmented meters. The quote becomes a pill (top and bottom edges only)."),
  pieceCard(60, 160, "Days left in life · Island", "Orange ring, filled by life used. Label: 36% or 18,642d.", [pill(106, 18, 60, 160, "black"), ring("life", 136, 74, 44, 0.36, "black", { label: "36%" })]),
  pieceCard(390, 160, "Life grid · Island", "8 segments, one per decade of an 80-year life.", [pill(116, 14, 40, 168, "black"), meter(136, 24, 8, 3, RING.life, "black", 148)]),
  pieceCard(720, 160, "Days left this year · Island", "Green ring, filled by the year used. Label: 94% or 21d.", [pill(106, 18, 60, 160, "black"), ring("year", 136, 74, 44, 0.94, "black", { label: "21d" })]),
  pieceCard(1050, 160, "Year grid · Island", "12 segments, one per month; the current one is dimmer.", [pill(116, 14, 40, 168, "black"), meter(136, 24, 12, 12, RING.year, "black", 148)]),
  pieceCard(1380, 160, "Days left this week · Island", "Yellow ring, or 7 day dots stacked in the bar.", [pill(70, 18, 60, 160, "black"), ring("week", 100, 74, 44, 0.43, "black", { label: "4d" }), pill(156, 14, 40, 168, "black"), meter(176, 24, 7, 3, RING.week, "black", 148)]),
  pieceCard(60, 490, "Quote of the day · Island", "A pill that hangs under the clock or sits on the bottom edge.", [pill(20, 76, 232, 44, "black"), T("“", 34, 80, { size: 30, color: "#ffffff", family: WP }), T("Well begun is half done.", 58, 89, { size: 14, color: "#ffffff", family: WP })]),
]));

// Row 4: editor controls for the new design
function seg(x, y, w, opts, active, h = 30, size = 11.5) {
  const pad = 3, iw = (w - pad * 2) / opts.length;
  return [
    R(x, y, w, h, { fill: C.field, stroke: C.border, radius: 9 }),
    ...opts.map((t, i) => [
      i === active ? R(x + pad + i * iw, y + pad, iw, h - pad * 2, { fill: C.panel2, stroke: C.border2, radius: 7 }) : null,
      T(t, x + pad + i * iw, y + (h - 15) / 2, { size, w: iw, align: "center", weight: i === active ? 600 : 500, color: i === active ? C.text : C.muted }),
    ]),
  ];
}
const tog = (x, y, on) => [R(x, y, 34, 20, { fill: on ? C.accent : C.border2, radius: 10 }), R(on ? x + 16 : x + 2, y + 2, 16, 16, { fill: on ? "#0a0a0a" : C.muted, ellipse: true })];
const lab = (t, x, y) => T(t, x, y, { size: 12, color: C.muted, weight: 500 });
function islandCard(x, y, w) {
  const iw = w - 28;
  return [
    R(x, y, w, 372, { fill: C.panel2, stroke: C.accent, radius: 12 }),
    T("Island bar", x + 14, y + 14, { size: 14, weight: 600, color: C.text }), R(x + 98, y + 14, 34, 17, { fill: C.accentSoft, radius: 5 }), T("NEW", x + 98, y + 16, { size: 10, weight: 700, color: C.accent2, w: 34, align: "center" }),
    tog(x + w - 48, y + 13, true),
    T("In the bar: Days left in life · Days left this year · Days left this week", x + 14, y + 42, { size: 11.5, color: C.dim, w: iw, lh: "145%" }),
    lab("Edge", x + 14, y + 84), seg(x + 14, y + 104, iw, ["Right", "Left", "Top", "Bottom"], 0),
    lab("Label", x + 14, y + 146), seg(x + 14, y + 166, iw, ["%", "Days left", "Icon only"], 0),
    lab("Style", x + 14, y + 208), seg(x + 14, y + 228, iw, ["Black", "Glass", "Light"], 1),
    lab("Noise", x + 14, y + 272), T("20%", x + iw - 46, y + 272, { size: 12, color: C.text2, w: 60, align: "right", weight: 500 }),
    R(x + 14, y + 298, iw, 4, { fill: C.border2, radius: 2 }), R(x + 14, y + 298, iw * 0.2, 4, { fill: C.accent, radius: 2 }), R(x + 14 + iw * 0.2 - 8, y + 292, 16, 16, { fill: C.text, ellipse: true }),
    T("Drag the bar along its edge on the phone. Set a piece's design to Island to add it.", x + 14, y + 324, { size: 11.5, color: C.dim, w: iw, lh: "145%" }),
  ];
}
function pieceRow(x, y, w, name, opts, active, on = true) {
  return [
    R(x, y, w, 78, { fill: C.panel2, stroke: C.border, radius: 12 }),
    T(name, x + 14, y + 13, { size: 13, weight: 500, color: on ? C.text : C.muted }), tog(x + w - 48, y + 12, on),
    seg(x + 10, y + 40, w - 20, opts, active, 28, 11),
  ];
}
function textPanelNew(x, y, w) {
  return [
    T("Pieces", x, y, { size: 14, weight: 600, color: C.text }),
    islandCard(x, y + 30, w),
    T("LIFE", x, y + 420, { size: 10.5, weight: 600, color: C.dim, ls: 1.2 }),
    pieceRow(x, y + 438, w, "Days left in life", ["Battery", "Big", "Stacked", "◉ Island"], 3),
    pieceRow(x, y + 524, w, "Life grid", ["Circles", "Dots", "Bars", "▮ Island"], 1),
    T("YEAR", x, y + 616, { size: 10.5, weight: 600, color: C.dim, ls: 1.2 }),
    pieceRow(x, y + 634, w, "Days left this year", ["Sentence", "Big", "Fraction", "◉ Island"], 3),
  ];
}
frames.push(F("Island bar · Editor controls", 0, 2880, 2000, 1060, { fill: "#050505" }, [
  header(60, 50, "Editor: Text tab with the island bar", "Each picker gets a 4th option, Island. The Island bar card sets edge, label and style for every piece in it. Same card on desktop (left column) and in the iPhone sheet."),
  R(60, 160, 360, 844, { fill: C.panel, stroke: C.border, radius: 14 }),
  textPanelNew(76, 180, 328),
  phone("Preview with the bar (Right · Glass + noise · %)", 500, 140, BG.night, [
    blobs(PW, PH),
    edgeBar("right", PH * 0.52, ["life", "year", "week"], "glassNoise", "pct"),
    R(PW - 74, PH * 0.52 - 150, 74, 300, { stroke: C.accent2, radius: 10, sw: 1.5, name: "selected bar outline" }),
    R(PW - 214, PH * 0.52 - 14, 130, 28, { fill: "#000000bf", radius: 8 }),
    T("↕ drag (editor only)", PW - 214, PH * 0.52 - 7, { size: 12, color: "#fdba74", w: 130, align: "center", weight: 600 }),
  ]),
  F("Mobile · Text tab", 1020, 140, 390, 844, { fill: C.bg }, [
    T("Life Calendar", 16, 50, { size: 16, weight: 600, color: C.text }),
    F("mini phone", 133, 88, 124, 260, { fills: BG.night, radius: 18 }, [
      blobs(124, 260),
      V(edgeBarPath("right", 90, 180, 24, 8, 124, 260), { fill: "#ffffff2e", effects: barEffects("glassNoise") }),
      ...["life", "year", "week"].map((k, i) => R(124 - 12 - 8, 102 + i * 27, 16, 16, { fill: RING[k], ellipse: true, arc: { arcStart: -90, arcSweep: 360 * VALUES.pct[k][1], arcInner: 0.75 } })),
    ]),
    R(0, 370, 390, 510, { fill: C.panel, stroke: C.border, radius: 22 }),
    ...["You", "BG", "Filter", "Text", "Share"].map((t, i) => [i === 3 ? R(12 + i * 73.2 + 4, 392, 65, 34, { fill: C.accentSoft, stroke: C.accent, radius: 10 }) : null, T(t, 12 + i * 73.2, 401, { size: 13, weight: i === 3 ? 600 : 500, color: i === 3 ? C.accent2 : C.muted, w: 73.2, align: "center" })]),
    R(0, 436, 390, 1, { fill: C.border }),
    islandCard(16, 450, 358),
  ]),
]));

// Row 5: glass vs glass + noise
const glassCrop = (name, x, y, withBlobs, style) => F(name, x, y, 300, 480, { fills: BG.night, radius: 28 }, [
  withBlobs ? blobs(300, 480) : null,
  edgeBar("right", 240, ["life", "year", "week"], style, "pct", 300, 480),
]);
frames.push(F("Island bar · Glass + noise", 0, 4040, 2000, 760, { fill: "#050505" }, [
  header(60, 50, "Glass + noise", "Same recipe as the Filter layer's glass: a blurred copy of the background, a white tint, and the noise texture on top. Noise is a slider (0 to 100%), like the Filter layer's."),
  glassCrop("Glass · blur only", 60, 160, true, "glass"),
  glassCrop("Glass + noise", 400, 160, true, "glassNoise"),
  glassCrop("Glass + noise on a plain gradient", 740, 160, false, "glassNoise"),
  T("Glass · blur only", 60, 664, { size: 14, color: C.text2, w: 300, align: "center" }),
  T("Glass + noise (20%)", 400, 664, { size: 14, color: C.text2, w: 300, align: "center" }),
  T("On a plain gradient there is nothing to blur, so it reads as a frosted tint", 740, 664, { size: 13, color: C.muted, w: 300, align: "center", lh: "145%" }),
]));

const script = [
  { command: "text.loadFont", params: { path: "D:/project/lifecalendar2/public/fonts/Geist-Regular.ttf" } },
  { command: "page.add", params: { name: "Island bar designs" } },
  { command: "page.setBackground", params: { color: "#050505" } },
  ...frames.map((f) => ({ command: "node.create", params: { ...f, select: false } })),
];
writeFileSync(process.argv[2], JSON.stringify(script));
console.log("frames", frames.length);
