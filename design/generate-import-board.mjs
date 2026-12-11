// Stage 2, board 09: Import layout / Copy as JSON / AI guide.
// Run: node design/generate-import-board.mjs <out.json>, then
// figcraft-cli run <out.json> --out design/stage2-import.figcraft
import { writeFileSync } from "node:fs";

const C = {
  board: "#e6e6e8", panel: "#ffffff", panel2: "#f5f5f6", field: "#f5f5f6", border: "#ebebed", border2: "#dcdce0",
  text: "#111113", text2: "#3f3f46", muted: "#71717a", dim: "#a1a1aa", accent: "#3b6fd4", accentSoft: "#e8f0fd", primary: "#111113", green: "#16a34a", amber: "#b45309", amberSoft: "#fef3c7",
};
const T = (text, x, y, o = {}) => ({
  type: "text", x, y, text, name: String(text).slice(0, 28), ...(o.w ? { width: o.w } : {}),
  props: { fontFamily: o.mono ? "Consolas" : "Inter", fontSize: o.size ?? 13, fontWeight: o.weight ?? 400, fill: o.color ?? C.text2, textAlign: o.align ?? "left", textAutoResize: o.w ? "height" : "widthAndHeight", ...(o.lh ? { lineHeight: o.lh } : {}), ...(o.ls !== undefined ? { letterSpacing: o.ls } : {}) },
});
const R = (x, y, w, h, o = {}) => ({ type: o.ellipse ? "ellipse" : "rectangle", x, y, width: w, height: h, name: "rect", props: { fill: o.fill ?? "none", ...(o.stroke ? { stroke: o.stroke, strokeWeight: o.sw ?? 1, strokeAlign: "inside" } : {}), ...(o.radius !== undefined && !o.ellipse ? { cornerRadius: o.radius } : {}) } });
const btn = (x, y, w, t, primary) => [R(x, y, w, 36, { fill: primary ? C.primary : "#ffffff", stroke: primary ? undefined : C.border2, radius: 18 }), T(t, x, y + 10, { size: 12.5, weight: primary ? 600 : 500, color: primary ? "#ffffff" : C.text, w, align: "center" })];

const JSON_TEXT = `{
  "version": 2,
  "lockScreen": { "widgets": "under-clock" },
  "theme": { "name": "photo", "accent": "#ff4b36" },
  "island": { "edge": "left", "position": 56 },
  "pieces": [
    { "piece": "daysLife", "design": "island" },
    { "piece": "daysYear", "design": "island" },
    { "piece": "daysLife", "design": "hero",
      "x": 7, "y": 75, "size": 88 },
    { "piece": "clock", "design": "big" }
  ],
  "quotes": { "source": "mine", "list": [
    { "text": "Rest. Reset. Restart. Refocus." } ] }
}`;

const kids = [
  T("Import a layout, or let an AI design it", 60, 50, { size: 28, weight: 600, color: C.text }),
  T("Share → Import layout. Paste the JSON an AI wrote for you; the site checks it, fixes what it can, and shows what will change before you apply.", 60, 92, { size: 15, color: C.muted, w: 1300, lh: "150%" }),
  ...[["1", "Copy AI prompt", "Guide + your current layout + your lock-screen settings, ready to paste into a chat."], ["2", "Talk to the AI", "Attach your wallpaper image and say what you want. It answers with a JSON block."], ["3", "Paste and apply", "Upload the image here, paste the JSON, check the summary, press Apply. Undo restores the old layout."]].map(([n, t, s], i) => [
    R(60 + i * 410, 170, 390, 110, { fill: C.panel, stroke: C.border, radius: 18 }), R(80 + i * 410, 190, 28, 28, { fill: C.primary, radius: 14 }), T(n, 80 + i * 410, 196, { size: 13, weight: 700, color: "#fff", w: 28, align: "center" }),
    T(t, 120 + i * 410, 194, { size: 15, weight: 600, color: C.text }), T(s, 80 + i * 410, 230, { size: 12.5, color: C.muted, w: 350, lh: "145%" }),
  ]),
  R(60, 320, 800, 600, { fill: C.panel, stroke: C.border, radius: 22 }),
  T("Import layout", 88, 346, { size: 18, weight: 600, color: C.text }), T("✕", 824, 348, { size: 14, color: C.muted }),
  R(88, 388, 460, 430, { fill: C.field, stroke: C.accent, radius: 14 }), T(JSON_TEXT, 104, 402, { size: 11.5, color: C.text2, mono: true, lh: "150%", w: 430 }),
  T("WHAT WILL CHANGE", 572, 392, { size: 11, weight: 600, color: C.dim, ls: 0.8 }),
  ...["3 pieces go into the island bar (left edge)", "Days left in life · Hero at 7%, 75%", "Theme: your photo, accent red", "1 quote of your own", "Widgets: under the clock"].map((t, i) => [T("✓", 572, 418 + i * 30, { size: 13, weight: 700, color: C.green }), T(t, 594, 418 + i * 30, { size: 12.5, color: C.text2, w: 250 })]),
  R(572, 580, 260, 92, { fill: C.amberSoft, radius: 12 }), T("1 thing skipped", 586, 592, { size: 12.5, weight: 600, color: C.amber }), T("Unknown piece “clock”. The lock-screen clock is drawn by iOS, not the wallpaper.", 586, 612, { size: 11.5, color: C.amber, w: 232, lh: "145%" }),
  R(572, 690, 260, 60, { fill: C.panel2, radius: 12 }), T("Pieces placed on the clock, widgets or off screen are moved to the nearest free spot.", 586, 702, { size: 11.5, color: C.muted, w: 232, lh: "145%" }),
  ...btn(88, 848, 150, "Paste from clipboard"), ...btn(560, 848, 100, "Cancel"), ...btn(672, 848, 160, "Apply layout", true),
  R(900, 320, 380, 290, { fill: C.panel, stroke: C.border, radius: 22 }), T("Share", 924, 344, { size: 16, weight: 600, color: C.text }), T("LAYOUT AS TEXT", 924, 386, { size: 11, weight: 600, color: C.dim, ls: 0.8 }),
  ...btn(924, 410, 332, "Import layout…"), ...btn(924, 456, 332, "Copy layout as JSON"), ...btn(924, 502, 332, "Copy AI prompt", true),
  T("Open the AI guide ↗", 924, 556, { size: 12.5, weight: 500, color: C.accent }),
  R(900, 640, 380, 280, { fill: C.panel, stroke: C.border, radius: 22 }), T("The AI guide  ·  /guide.md", 924, 664, { size: 16, weight: 600, color: C.text }),
  ...["Every piece and its designs", "Themes, colours and sizes", "Careful areas with exact numbers", "Limits: 20 quotes, 140 characters", "Complete examples to copy"].map((t, i) => [R(924, 712 + i * 32, 6, 6, { fill: C.primary, ellipse: true }), T(t, 942, 705 + i * 32, { size: 13, color: C.text2 })]),
  T("Written from the site's own catalog, so it never goes out of date.", 924, 876, { size: 11.5, color: C.dim, w: 332 }),
];
const script = [
  { command: "page.setBackground", params: { color: C.board } },
  { command: "node.create", params: { type: "frame", x: 0, y: 0, width: 1340, height: 980, name: "09 · Import layout and AI guide", props: { fill: C.board, clip: true }, children: kids.flat(Infinity).filter(Boolean), select: false } },
];
writeFileSync(process.argv[2], JSON.stringify(script));
console.log("ok");
