// Generates a FigCraft script (JSON array of commands) for the /settings + /login redesign.
import { writeFileSync } from "node:fs";

const C = {
  bg: "#0a0a0a", panel: "#141414", panel2: "#1a1a1a", field: "#0f0f0f", border: "#262626", border2: "#333333",
  text: "#f5f5f5", text2: "#d4d4d4", muted: "#8a8a8a", dim: "#5c5c5c",
  accent: "#f97316", accent2: "#fb923c", accentSoft: "#2a160a", amber: "#fbbf24", red: "#f87171", green: "#4ade80",
};
const UI = "Inter";
const WP = "Geist";

// ---------- primitives ----------
const T = (text, x, y, o = {}) => ({
  type: "text", x, y, text, name: o.name ?? text.slice(0, 28),
  ...(o.w ? { width: o.w } : {}),
  props: {
    fontFamily: o.family ?? UI, fontSize: o.size ?? 13, fontWeight: o.weight ?? 400,
    fill: o.color ?? C.text2, textAlign: o.align ?? "left",
    ...(o.ls !== undefined ? { letterSpacing: o.ls } : {}),
    ...(o.lh ? { lineHeight: o.lh } : {}),
    ...(o.case ? { textCase: o.case } : {}),
    textAutoResize: o.w ? "height" : "widthAndHeight",
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
  },
});
const R = (x, y, w, h, o = {}) => ({
  type: o.ellipse ? "ellipse" : "rectangle", x, y, width: w, height: h, name: o.name ?? "rect",
  props: {
    ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }),
    ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: "inside" } : {}),
    ...(o.radius !== undefined && !o.ellipse ? { cornerRadius: o.radius } : {}),
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    ...(o.dashes ? { dashes: o.dashes } : {}),
    ...(o.effects ? { effects: o.effects } : {}),
  },
});
const F = (name, x, y, w, h, o = {}, children = []) => ({
  type: "frame", x, y, width: w, height: h, name,
  props: {
    ...(o.fills ? { fills: o.fills } : { fill: o.fill ?? "none" }),
    ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: "inside" } : {}),
    ...(o.radius !== undefined ? { cornerRadius: o.radius } : {}),
    clip: o.clip ?? true,
    ...(o.effects ? { effects: o.effects } : {}),
  },
  children: [children].flat(Infinity).filter(Boolean),
});
const shadow = [{ type: "dropShadow", color: "#00000099", offset: [0, 24], radius: 60, visible: true }];

// ---------- components ----------
const label = (t, x, y) => T(t, x, y, { size: 12, color: C.muted, weight: 500 });
const hint = (t, x, y, w) => T(t, x, y, { size: 11.5, color: C.dim, w, lh: "150%" });
function field(x, y, w, value, o = {}) {
  const h = o.h ?? 38;
  return [
    R(x, y, w, h, { fill: C.field, stroke: o.focus ? C.accent : C.border, radius: 10, name: "field" }),
    T(value, x + 12, y + (h - 16) / 2, { size: 13.5, color: o.placeholder ? C.dim : C.text, name: "value" }),
    o.select ? T("⌄", x + w - 22, y + (h - 22) / 2 - 2, { size: 15, color: C.muted }) : null,
    o.icon ? T(o.icon, x + w - 26, y + (h - 16) / 2, { size: 13, color: C.muted }) : null,
  ];
}
function labeled(x, y, w, lab, value, o = {}) {
  return [label(lab, x, y), field(x, y + 20, w, value, o)];
}
function button(x, y, w, h, t, kind = "primary", o = {}) {
  const fill = kind === "primary" ? C.accent : kind === "secondary" ? C.panel2 : "none";
  const stroke = kind === "secondary" || kind === "outline" ? C.border2 : undefined;
  const color = kind === "primary" ? "#0a0a0a" : kind === "ghost" ? C.muted : C.text;
  return [
    R(x, y, w, h, { fill, stroke, radius: o.radius ?? 10, name: `btn ${t}` }),
    T(t, x, y + (h - 16) / 2, { size: o.size ?? 13, weight: kind === "primary" ? 600 : 500, color, w, align: "center" }),
  ];
}
function segmented(x, y, w, opts, active, o = {}) {
  const h = o.h ?? 36, n = opts.length, pad = 3, iw = (w - pad * 2) / n;
  return [
    R(x, y, w, h, { fill: C.field, stroke: C.border, radius: 10, name: "segmented" }),
    ...opts.map((t, i) => [
      i === active ? R(x + pad + i * iw, y + pad, iw, h - pad * 2, { fill: o.activeFill ?? C.panel2, stroke: o.activeStroke ?? C.border2, radius: 8 }) : null,
      T(t, x + pad + i * iw, y + (h - 15) / 2, {
        size: o.size ?? 12.5, w: iw, align: "center", weight: i === active ? 600 : 500,
        color: i === active ? (o.activeColor ?? C.text) : C.muted,
      }),
    ]),
  ];
}
function toggle(x, y, on) {
  return [
    R(x, y, 34, 20, { fill: on ? C.accent : C.border2, radius: 10, name: "toggle" }),
    R(on ? x + 16 : x + 2, y + 2, 16, 16, { fill: on ? "#0a0a0a" : C.muted, ellipse: true }),
  ];
}
function slider(x, y, w, lab, val, frac) {
  return [
    label(lab, x, y), T(val, x + w - 60, y, { size: 12, color: C.text2, w: 60, align: "right", weight: 500 }),
    R(x, y + 26, w, 4, { fill: C.border2, radius: 2 }),
    R(x, y + 26, Math.max(4, w * frac), 4, { fill: C.accent, radius: 2 }),
    R(x + w * frac - (frac < 0.02 ? 0 : 8), y + 20, 16, 16, { fill: C.text, ellipse: true }),
  ];
}
function card(x, y, w, h, title, o = {}) {
  return [
    R(x, y, w, h, { fill: C.panel, stroke: C.border, radius: 14, name: `card ${title}` }),
    title ? T(title, x + 16, y + 16, { size: 11, weight: 600, color: C.muted, ls: 1.2, case: "upper" }) : null,
    o.right ? T(o.right, x + w - 16 - 160, y + 16, { size: 11.5, color: C.dim, w: 160, align: "right" }) : null,
  ];
}
function copyRow(x, y, w, lab, value, o = {}) {
  return [
    label(lab, x, y),
    o.badge ? [R(x + o.badgeX, y - 1, o.badgeW, 17, { fill: C.accentSoft, radius: 5 }), T(o.badge, x + o.badgeX, y + 1, { size: 10, weight: 600, color: C.accent2, w: o.badgeW, align: "center" })] : null,
    R(x, y + 20, w, 36, { fill: C.field, stroke: C.border, radius: 10 }),
    T(value, x + 12, y + 30, { size: 12, color: C.text2, family: "Segoe UI" }),
    R(x + w - 70, y + 21, 69, 34, { fill: C.field, radius: 10 }),
    button(x + w - 66, y + 23, 62, 30, o.copied ? "Copied ✓" : "Copy", o.copied ? "secondary" : "primary", { size: 12, radius: 8 }),
  ];
}
const divider = (x, y, w) => R(x, y, w, 1, { fill: C.border });

// ---------- phone preview (mock of the wallpaper; the real one is the unchanged live render) ----------
function phone(x, y, w, o = {}) {
  const h = Math.round(w * 2556 / 1179), s = w / 1179;
  const kids = [];
  kids.push(R(0, 0, w, h, { fills: [{ type: "linearGradient", stops: o.bg ?? ["#070b14", "#24183a"], from: [0.5, 0], to: [0.5, 1] }], name: "BG" }));
  kids.push(R(0, 0, w, h * 0.18, { fill: "#00000033", name: "iOS clock zone" }));
  kids.push(R(0, h * 0.18, w, 1, { fill: "#ffffff33" }));
  kids.push(T("iOS CLOCK", 0, h * 0.075, { size: Math.max(7, 40 * s), color: "#ffffff70", w, align: "center", ls: 2, family: WP }));
  const gx = w * 0.07, gy = h * 0.26, gw = w * 0.86, gh = h * 0.6;
  kids.push(R(gx, gy, gw, gh, { fill: "#ffffff", opacity: 0.1, radius: 70 * s, name: "Filter (glass)" }));
  kids.push(R(gx, gy, gw, gh, { stroke: o.layer === "filter" ? C.accent2 : "#ffffff22", radius: 70 * s, sw: o.layer === "filter" ? 2 : 1 }));
  if (o.layer === "filter") for (const [hx, hy] of [[gx, gy], [gx + gw, gy], [gx, gy + gh], [gx + gw, gy + gh]]) kids.push(R(hx - 7, hy - 7, 14, 14, { fill: C.accent2, ellipse: true }));
  const fs = (n) => Math.max(5, n * s);
  const sel = o.layer === "text";
  const piece = (px, py, pw, ph, selected) => selected ? R(px - 4, py - 4, pw + 8, ph + 8, { stroke: C.accent2, radius: 6, sw: 1.5, dashes: [4, 3] }) : null;
  kids.push(T("18,642", 0, h * 0.29, { size: fs(150), color: "#ffffff", w, align: "center", family: WP }));
  kids.push(T("days left in life", 0, h * 0.29 + fs(170), { size: fs(44), color: "#ffffffaa", w, align: "center", family: WP }));
  kids.push(piece(w * 0.22, h * 0.29, w * 0.56, fs(170) + fs(56), sel));
  const cols = 26, rows = 13, gx0 = w * 0.14, gy0 = h * 0.43, step = (w * 0.72) / cols, d = step * 0.55;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const idx = r * cols + c, lived = idx < cols * rows * 0.38;
    kids.push(R(gx0 + c * step, gy0 + r * step, d, d, { fill: lived ? "#ffffff" : "#ffffff30", ellipse: true, name: "dot" }));
  }
  kids.push(piece(gx0, gy0, step * cols - (step - d), step * rows - (step - d), sel));
  kids.push(T("21 days left this year", 0, h * 0.63, { size: fs(46), color: "#ffffffcc", w, align: "center", family: WP }));
  const ycols = 30, yrows = 6, ys = (w * 0.66) / ycols, yd = ys * 0.6, yx0 = w * 0.17, yy0 = h * 0.665;
  for (let r = 0; r < yrows; r++) for (let c = 0; c < ycols; c++) {
    const i = r * ycols + c;
    kids.push(R(yx0 + c * ys, yy0 + r * ys, yd, yd, { fill: i < 166 ? "#ffffffcc" : "#ffffff30", radius: 1, name: "day" }));
  }
  kids.push(T("4 days left this week", 0, h * 0.79, { size: fs(42), color: "#ffffffaa", w, align: "center", family: WP }));
  kids.push(T("“Well begun is half done.”", 0, h * 0.83, { size: fs(38), color: "#ffffff80", w, align: "center", family: WP }));
  if (sel && o.dragLabel) kids.push(R(w * 0.3, h * 0.385, w * 0.4, fs(80), { fill: "#000000bf", radius: 6 }), T("x 540  y 1210", w * 0.3, h * 0.385 + fs(16), { size: fs(44), color: "#fdba74", w: w * 0.4, align: "center", family: WP }));
  const bez = Math.max(5, Math.round(w * 0.025));
  return F(o.name ?? "Phone preview", x - bez, y - bez, w + bez * 2, h + bez * 2, { fill: "#262626", radius: w * 0.13 + bez, effects: shadow }, [
    F("Screen (unchanged live render)", bez, bez, w, h, { fill: "#111111", radius: w * 0.13 }, kids),
  ]);
}

// ---------- shared panel content ----------
function youCard(x, y, w) {
  const half = (w - 32 - 10) / 2;
  const h = 300;
  return { h, nodes: [
    card(x, y, w, h, "Your calendar"),
    labeled(x + 16, y + 44, half, "Birthday", "1994-03-18", { icon: "▦" }),
    labeled(x + 16 + half + 10, y + 44, half, "Life expectancy", "80 years"),
    labeled(x + 16, y + 110, w - 32, "Screen", "iPhone 15 Pro · 1179 × 2556", { select: true }),
    label("Timezone", x + 16, y + 176),
    field(x + 16, y + 196, w - 32 - 108, "Asia/Bangkok", { select: true }),
    button(x + w - 16 - 100, y + 196, 100, 38, "Use my zone", "secondary", { size: 12.5 }),
    hint("When the wallpaper rolls over to the next day.", x + 16, y + 244, w - 32),
    hint("Saved on this device automatically.", x + 16, y + 266, w - 32),
  ] };
}
function layerTabs(x, y, w, active) {
  return [
    T("LAYERS", x, y, { size: 11, weight: 600, color: C.muted, ls: 1.2 }),
    T("front → back", x + w - 120, y, { size: 11.5, color: C.dim, w: 120, align: "right" }),
    segmented(x, y + 22, w, ["Aa  Text", "◧  Filter", "▨  BG"], active, { h: 40, size: 13, activeFill: C.accentSoft, activeStroke: C.accent, activeColor: C.accent2 }),
  ];
}
const PIECES = [
  ["LIFE", [["Days left in life", true, ["Battery", "Big number", "Stacked"], 1], ["Life grid", true, ["Split circles", "Dots", "Bars"], 1]]],
  ["YEAR", [["Days left this year", true, ["Sentence", "Big number", "Fraction"], 0], ["Year grid", true, ["Dots", "Compact", "Months"], 1]]],
  ["WEEK", [["Days left this week", true, ["Sentence", "Big number", "Day pills"], 0]]],
  ["QUOTE", [["Quote of the day", false, ["Classic", "Card", "Italic"], 0]]],
];
function textPanel(x, y, w) {
  const out = []; let cy = y;
  out.push(T("Pieces", x, cy, { size: 14, weight: 600, color: C.text }));
  out.push(hint("Toggle a piece, pick its design, then drag it on the phone.", x, cy + 22, w));
  cy += 52;
  for (const [cat, items] of PIECES) {
    out.push(T(cat, x, cy, { size: 10.5, weight: 600, color: C.dim, ls: 1.2 }));
    cy += 18;
    for (const [name, on, opts, act] of items) {
      out.push(R(x, cy, w, 78, { fill: C.panel2, stroke: C.border, radius: 12 }));
      out.push(T(name, x + 14, cy + 13, { size: 13, weight: 500, color: on ? C.text : C.muted }));
      out.push(toggle(x + w - 48, cy + 12, on));
      out.push(segmented(x + 10, cy + 40, w - 20, opts, act, { h: 28, size: 11.5 }));
      cy += 86;
    }
    cy += 4;
  }
  return { h: cy - y, nodes: out };
}
function bgPanel(x, y, w) {
  const out = []; const tw = (w - 30) / 4;
  out.push(T("Background", x, y, { size: 14, weight: 600, color: C.text }));
  out.push(hint("Pick a demo gradient or upload one photo. Drag on the phone to pan.", x, y + 22, w));
  const g = [["Night", "#070b14", "#24183a"], ["Ember", "#140805", "#6a2e14"], ["Forest", "#06140f", "#1c4a38"], ["Slate", "#0c1016", "#3a4658"]];
  g.forEach(([n, a, b], i) => {
    const tx = x + i * (tw + 10);
    out.push(R(tx, y + 66, tw, tw * 1.5, { fills: [{ type: "linearGradient", stops: [a, b], from: [0.5, 0], to: [0.5, 1] }], radius: 10, stroke: i === 0 ? C.accent : C.border, sw: i === 0 ? 2 : 1 }));
    out.push(T(n, tx, y + 72 + tw * 1.5, { size: 11.5, color: i === 0 ? C.text : C.muted, w: tw, align: "center" }));
  });
  let cy = y + 98 + tw * 1.5;
  out.push(R(x, cy, w, 52, { fill: C.field, stroke: C.border2, radius: 12, dashes: [5, 4] }));
  out.push(T("⇪  Upload photo", x, cy + 10, { size: 13, weight: 500, color: C.text, w, align: "center" }));
  out.push(T("JPEG under 4 MB · needs upload key", x, cy + 29, { size: 11, color: C.dim, w, align: "center" }));
  cy += 68;
  out.push(slider(x, cy, w, "Size", "100%", 0.0));
  cy += 50;
  out.push(hint("Saves to cloud first if you have not yet.", x, cy, w));
  return { h: cy + 20 - y, nodes: out };
}
function filterPanel(x, y, w) {
  const out = [];
  out.push(T("Glass", x, y, { size: 14, weight: 600, color: C.text }));
  out.push(toggle(x + w - 34, y, true));
  out.push(hint("Drag the rectangle on the phone. Corners resize. Place it under the calendars.", x, y + 24, w));
  let cy = y + 66;
  out.push(slider(x, cy, w, "Corner curve", "70", 0.7)); cy += 52;
  out.push(slider(x, cy, w, "Opacity", "10%", 0.06)); cy += 52;
  out.push(slider(x, cy, w, "Noise", "20%", 0.2)); cy += 44;
  return { h: cy - y, nodes: out };
}
function importBanner(x, y, w) {
  return [
    R(x, y, w, 84, { fill: C.accentSoft, stroke: "#f9731680", radius: 12, name: "import prompt" }),
    T("This link has a layout. Load it?", x + 14, y + 12, { size: 13, weight: 600, color: C.text }),
    T("Replaces your saved one.", x + 14, y + 31, { size: 12, color: C.muted }),
    button(x + 14, y + 50, 92, 26, "Load layout", "primary", { size: 12, radius: 7 }),
    button(x + 112, y + 50, 68, 26, "Ignore", "secondary", { size: 12, radius: 7 }),
  ];
}
function cloudCard(x, y, w, o = {}) {
  const h = 214;
  return { h, nodes: [
    card(x, y, w, h, "Cloud", { right: o.status ?? "● Saved 2 min ago" }),
    labeled(x + 16, y + 44, w - 32, "Upload key", "••••••••••••", { icon: "◉" }),
    hint("Kept on this device. Ask the site owner for it.", x + 16, y + 106, w - 32),
    button(x + 16, y + 130, w - 32, 40, "Save to cloud", "primary"),
    T("Forget on this device", x + 16, y + 184, { size: 12, color: C.dim, w: w - 32, align: "center" }),
  ] };
}
function linksCard(x, y, w, o = {}) {
  const out = []; let cy = y + 44; const iw = w - 32;
  out.push(copyRow(x + 16, cy, iw, "Wallpaper link", "https://lifecal.app/w/k3f9…", { badge: "SHORTCUT", badgeX: 96, badgeW: 66, copied: o.copied })); cy += 66;
  out.push(copyRow(x + 16, cy, iw, "Edit link", "https://lifecal.app/settings?e…", { badge: "PRIVATE", badgeX: 60, badgeW: 56 })); cy += 66;
  out.push(copyRow(x + 16, cy, iw, "Access key", "c1a7e0…9b2d")); cy += 66;
  out.push(copyRow(x + 16, cy, iw, "Stateless link", "https://lifecal.app/api/life?b…")); cy += 62;
  out.push(hint("Stateless works without cloud; changes need re-pasting into the Shortcut. For an older ?birthday= link, add “&key=” plus the access key.", x + 16, cy, iw)); cy += 62;
  out.push(R(x + 16, cy, iw, 60, { fill: "#1f1a10", stroke: "#4a3a12", radius: 10 }));
  out.push(T("These links contain your birthday and this site's access key. Share the wallpaper link only with people you trust.", x + 28, cy + 9, { size: 11, color: "#d6b45a", w: iw - 24, lh: "145%" })); cy += 72;
  out.push(button(x + 16, cy, iw, 36, "Open PNG in a new tab  ↗", "outline", { size: 12.5 })); cy += 50;
  const h = cy - y;
  return { h, nodes: [card(x, y, w, h, "Links"), ...out] };
}
const STEPS = [
  "Open Shortcuts → Automation → + New Automation.",
  "Time of Day · e.g. 6:00 · Daily · Run Immediately → Next.",
  "New Blank Automation → add “Get Contents of URL”, paste the wallpaper link.",
  "Add “Set Wallpaper” → Lock Screen, turn off “Show Preview”.",
  "Tap Done.",
];
function shortcutCard(x, y, w, open = true) {
  const out = []; let cy = y + 46;
  if (open) {
    STEPS.forEach((s, i) => {
      out.push(R(x + 16, cy, 22, 22, { fill: C.panel2, stroke: C.border2, ellipse: true }));
      out.push(T(String(i + 1), x + 16, cy + 4, { size: 11, weight: 600, color: C.accent2, w: 22, align: "center" }));
      out.push(T(s, x + 48, cy + 3, { size: 12, color: C.text2, w: w - 64, lh: "145%" }));
      cy += s.length > 44 ? 46 : 30;
    });
    out.push(hint("Verified on iOS 17/18. Apple renames these actions between versions.", x + 16, cy + 2, w - 32)); cy += 40;
  }
  const h = open ? cy - y : 48;
  return { h, nodes: [
    R(x, y, w, h, { fill: C.panel, stroke: C.border, radius: 14 }),
    T("Set up the iOS Shortcut", x + 16, y + 15, { size: 13, weight: 600, color: C.text }),
    T(open ? "⌃" : "⌄", x + w - 32, y + 13, { size: 15, color: C.muted }),
    ...out,
  ] };
}

// ---------- DESKTOP ----------
function desktop(name, fx, fy, active, o = {}) {
  const W = 1440, H = 1240, kids = [];
  kids.push(R(0, 0, W, 64, { fill: "#0d0d0d" }), R(0, 64, W, 1, { fill: C.border }));
  kids.push(R(24, 20, 24, 24, { fill: C.accent, radius: 7 }), T("◴", 24, 22, { size: 15, color: "#0a0a0a", w: 24, align: "center", weight: 700 }));
  kids.push(T("Life Calendar", 58, 15, { size: 15, weight: 600, color: C.text }));
  kids.push(T("Wallpaper editor", 58, 35, { size: 11.5, color: C.muted }));
  kids.push(R(W - 444, 28, 8, 8, { fill: C.green, ellipse: true }), T("Saved to cloud · 2 min ago", W - 430, 23, { size: 12.5, color: C.muted }));
  kids.push(button(W - 252, 14, 132, 36, "Save to cloud", "primary"));
  kids.push(button(W - 108, 14, 84, 36, "Log out", "secondary", { size: 12.5 }));
  const lx = 24, lw = 360; let ly = 88;
  if (o.banner) { kids.push(importBanner(lx, ly, lw)); ly += 100; }
  const you = youCard(lx, ly, lw); kids.push(you.nodes); ly += you.h + 16;
  const panelTop = ly;
  const inner = active === 0 ? textPanel(lx + 16, panelTop + 96, lw - 32) : active === 1 ? filterPanel(lx + 16, panelTop + 96, lw - 32) : bgPanel(lx + 16, panelTop + 96, lw - 32);
  const ph = 96 + inner.h + 16;
  kids.push(R(lx, panelTop, lw, ph, { fill: C.panel, stroke: C.border, radius: 14 }));
  kids.push(layerTabs(lx + 16, panelTop + 16, lw - 32, active));
  kids.push(inner.nodes);
  const cx = 408, cw = 1440 - 408 - 364;
  const tbw = active === 0 ? 560 : 340, tbx = cx + (cw - tbw) / 2;
  kids.push(R(tbx, 88, tbw, 48, { fill: C.panel, stroke: C.border, radius: 12, name: "context toolbar" }));
  if (active === 0) {
    kids.push(T("Align", tbx + 14, 104, { size: 12, color: C.muted, weight: 500 }));
    const icons = ["⇤", "↔", "⇥", "⤒", "↕", "⤓"];
    icons.forEach((ic, i) => { const bx = tbx + 56 + i * 36 + (i >= 3 ? 8 : 0); kids.push(R(bx, 96, 32, 32, { fill: C.panel2, stroke: C.border2, radius: 8 }), T(ic, bx, 102, { size: 14, color: C.text, w: 32, align: "center" })); });
    kids.push(R(tbx + 288, 98, 1, 28, { fill: C.border2 }));
    kids.push(toggle(tbx + 302, 102, true), T("Snap to grid", tbx + 342, 104, { size: 12.5, color: C.text2, weight: 500 }));
    kids.push(R(tbx + 434, 98, 1, 28, { fill: C.border2 }));
    kids.push(R(tbx + 446, 99, 102, 26, { fill: C.accentSoft, radius: 13 }), T("2 selected  ✕", tbx + 446, 104, { size: 12, weight: 600, color: C.accent2, w: 102, align: "center" }));
  } else if (active === 1) {
    kids.push(T("◧  Filter layer · drag to move, corners resize", tbx, 104, { size: 12.5, color: C.text2, w: tbw, align: "center" }));
  } else {
    kids.push(T("▨  BG layer · drag on the phone to pan", tbx, 104, { size: 12.5, color: C.text2, w: tbw, align: "center" }));
  }
  const pw = 344;
  kids.push(phone(cx + (cw - pw) / 2, 168, pw, { layer: ["text", "filter", "bg"][active], dragLabel: active === 0 }));
  const capY = 168 + Math.round(pw * 2556 / 1179) + 26;
  kids.push(T(active === 0 ? "Drag pieces on the phone · Shift-click to select several" : "Live preview · matches the PNG pixel for pixel", cx, capY, { size: 12, color: C.dim, w: cw, align: "center" }));
  const rx = 1440 - 340, rw = 316; let ry = 88;
  const cl = cloudCard(rx, ry, rw); kids.push(cl.nodes); ry += cl.h + 16;
  const lk = linksCard(rx, ry, rw); kids.push(lk.nodes); ry += lk.h + 16;
  const sc = shortcutCard(rx, ry, rw, true); kids.push(sc.nodes);
  return F(name, fx, fy, W, H, { fill: C.bg }, kids);
}

// ---------- MOBILE ----------
function mobileShell(name, fx, fy, tab, content, o = {}) {
  const W = 390, H = 844, kids = [];
  kids.push(T("9:41", 28, 14, { size: 14, weight: 600, color: C.text }));
  kids.push(T("●●● ▮", W - 80, 14, { size: 11, color: C.text, w: 56, align: "right" }));
  kids.push(T("Life Calendar", 16, 50, { size: 16, weight: 600, color: C.text }));
  kids.push(R(16, 77, 7, 7, { fill: C.green, ellipse: true }), T("Saved · 2 min ago", 28, 72, { size: 11.5, color: C.muted }));
  kids.push(button(W - 150, 54, 90, 32, "Save", "primary", { size: 12.5, radius: 9 }));
  kids.push(R(W - 52, 54, 36, 32, { fill: C.panel2, stroke: C.border2, radius: 9 }), T("⋯", W - 52, 58, { size: 16, color: C.text, w: 36, align: "center" }));
  const sheetTop = o.sheetTop ?? 470;
  if (!o.expanded) {
    const pw = o.pw ?? 168, ph = Math.round(pw * 2556 / 1179);
    kids.push(phone((W - pw) / 2, 106, pw, { layer: ["you", "bg", "filter", "text", "share"][tab], name: "Phone preview (sticky)" }));
    if (o.toolbar) kids.push(o.toolbar(106 + ph + 14));
  } else {
    kids.push(R(16, 100, W - 32, 52, { fill: C.panel, stroke: C.border, radius: 12 }));
    kids.push(F("thumb", 26, 106, 18, 40, { fills: [{ type: "linearGradient", stops: ["#070b14", "#24183a"], from: [0.5, 0], to: [0.5, 1] }], radius: 4 }));
    kids.push(T("Preview tucked away while sharing", 54, 108, { size: 12.5, weight: 500, color: C.text }), T("Pull the sheet down to show the phone", 54, 127, { size: 11.5, color: C.muted }));
    kids.push(T("⌄", W - 46, 112, { size: 16, color: C.muted }));
  }
  kids.push(R(0, sheetTop, W, H - sheetTop + 30, { fill: C.panel, stroke: C.border, radius: 22, name: "bottom sheet" }));
  kids.push(R(W / 2 - 18, sheetTop + 8, 36, 4, { fill: C.border2, radius: 2 }));
  const tabs = ["You", "BG", "Filter", "Text", "Share"];
  const tw = (W - 24) / 5;
  tabs.forEach((t, i) => {
    const tx = 12 + i * tw;
    if (i === tab) kids.push(R(tx + 4, sheetTop + 22, tw - 8, 34, { fill: C.accentSoft, stroke: C.accent, radius: 10 }));
    kids.push(T(t, tx, sheetTop + 31, { size: 13, weight: i === tab ? 600 : 500, color: i === tab ? C.accent2 : C.muted, w: tw, align: "center" }));
  });
  kids.push(R(0, sheetTop + 66, W, 1, { fill: C.border }));
  kids.push(F("sheet content (scrolls)", 0, sheetTop + 67, W, H - sheetTop - 67, { fill: "none" }, content(16, 14, W - 32)));
  kids.push(R(W / 2 - 67, H - 10, 134, 5, { fill: "#ffffff", radius: 3 }));
  return F(name, fx, fy, W, H, { fill: C.bg }, kids);
}
function mobileText(fx, fy) {
  const toolbar = (y) => [
    R(16, y, 358, 40, { fill: C.panel, stroke: C.border, radius: 12 }),
    ...["⇤", "↔", "⇥", "⤒", "↕", "⤓"].map((ic, i) => [R(22 + i * 33, y + 5, 30, 30, { fill: C.panel2, radius: 7 }), T(ic, 22 + i * 33, y + 11, { size: 13, color: C.text, w: 30, align: "center" })]),
    R(222, y + 8, 1, 24, { fill: C.border2 }),
    R(230, y + 7, 66, 26, { fill: C.accentSoft, stroke: C.accent, radius: 13 }), T("Multi ✓", 230, y + 12, { size: 11.5, weight: 600, color: C.accent2, w: 66, align: "center" }),
    R(302, y + 7, 66, 26, { fill: C.panel2, stroke: C.border2, radius: 13 }), T("Snap ✓", 302, y + 12, { size: 11.5, weight: 600, color: C.text, w: 66, align: "center" }),
  ];
  return mobileShell("Mobile · Text", fx, fy, 3, (x, y, w) => textPanel(x, y, w).nodes, { toolbar, sheetTop: 530, pw: 168 });
}
function mobileBg(fx, fy) {
  return mobileShell("Mobile · BG", fx, fy, 1, (x, y, w) => bgPanel(x, y, w).nodes, { sheetTop: 500, pw: 170 });
}
function mobileFilter(fx, fy) {
  return mobileShell("Mobile · Filter", fx, fy, 2, (x, y, w) => filterPanel(x, y, w).nodes, { sheetTop: 560, pw: 196 });
}
function youCardFlat(x, y, w) {
  const half = (w - 10) / 2;
  return [
    labeled(x, y, half, "Birthday", "1994-03-18"),
    labeled(x + half + 10, y, half, "Life expectancy", "80 years"),
    labeled(x, y + 66, w, "Screen", "iPhone 15 Pro · 1179 × 2556", { select: true }),
    label("Timezone", x, y + 132),
    field(x, y + 152, w - 108, "Asia/Bangkok", { select: true }),
    button(x + w - 100, y + 152, 100, 38, "Use my zone", "secondary", { size: 12.5 }),
    hint("When the wallpaper rolls over to the next day.", x, y + 198, w),
  ];
}
function mobileYou(fx, fy) {
  return mobileShell("Mobile · You (with import prompt)", fx, fy, 0, (x, y, w) => [importBanner(x, y, w), youCardFlat(x, y + 100, w)], { sheetTop: 330, pw: 100 });
}
function cloudCardFlat(x, y, w) {
  return [
    T("CLOUD", x, y, { size: 11, weight: 600, color: C.muted, ls: 1.2 }),
    labeled(x, y + 22, w, "Upload key", "••••••••••••", { icon: "◉" }),
    button(x, y + 86, w - 120, 40, "Save to cloud", "primary"),
    button(x + w - 110, y + 86, 110, 40, "Forget key", "secondary", { size: 12.5 }),
    hint("Kept on this device. Saved 2 min ago.", x, y + 134, w),
    divider(x, y + 166, w),
    T("LINKS", x, y + 184, { size: 11, weight: 600, color: C.muted, ls: 1.2 }),
  ];
}
function mobileShare(fx, fy) {
  return mobileShell("Mobile · Share (sheet expanded)", fx, fy, 4, (x, y, w) => {
    const lk = linksCard(x - 16, y + 172, w + 32, { copied: true });
    return [cloudCardFlat(x, y, w), lk.nodes.slice(1)];
  }, { expanded: true, sheetTop: 164 });
}

// ---------- LOGIN ----------
function loginCard(x, y, w, err) {
  const h = err ? 300 : 276;
  return [
    R(x, y, w, h, { fill: C.panel, stroke: C.border, radius: 18, effects: shadow }),
    R(x + 24, y + 26, 32, 32, { fill: C.accent, radius: 9 }), T("◴", x + 24, y + 30, { size: 18, color: "#0a0a0a", w: 32, align: "center", weight: 700 }),
    T("LIFE CALENDAR", x + 66, y + 26, { size: 11, weight: 600, color: C.accent2, ls: 2 }),
    T("Log in to edit", x + 66, y + 40, { size: 18, weight: 600, color: C.text }),
    T("This editor is private. Enter the site password.", x + 24, y + 82, { size: 13, color: C.muted, w: w - 48 }),
    label("Password", x + 24, y + 118),
    field(x + 24, y + 138, w - 48, "••••••••", { focus: !err, icon: "◉", h: 42 }),
    err ? [R(x + 24, y + 138, w - 48, 42, { stroke: C.red, radius: 10 }), T("Wrong password.", x + 24, y + 188, { size: 12.5, color: C.red })] : null,
    button(x + 24, y + (err ? 216 : 196), w - 48, 42, "Log in", "primary"),
    T("Your wallpaper link keeps working without logging in.", x + 24, y + (err ? 270 : 250), { size: 11.5, color: C.dim, w: w - 48, align: "center" }),
  ];
}
function loginDesktop(fx, fy) {
  const W = 1440, H = 900;
  return F("Login · Desktop", fx, fy, W, H, { fills: [{ type: "radialGradient", stops: ["#2a1608", "#0a0a0a"], from: [0.5, 0.0], to: [0.5, 0.75] }] }, [
    loginCard((W - 400) / 2, 280, 400, false),
  ]);
}
function loginMobile(fx, fy) {
  const W = 390, H = 844;
  return F("Login · Mobile (error)", fx, fy, W, H, { fills: [{ type: "radialGradient", stops: ["#2a1608", "#0a0a0a"], from: [0.5, 0.0], to: [0.5, 0.7] }] }, [
    T("9:41", 28, 14, { size: 14, weight: 600, color: C.text }),
    loginCard(16, 240, W - 32, true),
  ]);
}

// ---------- assemble ----------
const frames = [
  desktop("Desktop · Text layer", 0, 0, 0),
  desktop("Desktop · Filter layer + import prompt", 1540, 0, 1, { banner: true }),
  desktop("Desktop · BG layer", 3080, 0, 2),
  mobileText(0, 1400), mobileBg(490, 1400), mobileFilter(980, 1400), mobileYou(1470, 1400), mobileShare(1960, 1400),
  loginDesktop(0, 2400), loginMobile(1540, 2400),
];
const script = [
  { command: "text.loadFont", params: { path: "D:/project/lifecalendar2/public/fonts/Geist-Regular.ttf" } },
  { command: "page.setBackground", params: { color: "#050505" } },
  ...frames.map((f) => ({ command: "node.create", params: { ...f, select: false } })),
];
writeFileSync(process.argv[2], JSON.stringify(script));
console.log("frames", frames.length, "bytes", JSON.stringify(script).length);
