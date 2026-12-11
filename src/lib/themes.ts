// Wallpaper themes: each sets the backdrop, the text colour and the accent together.
// `.ts` imports on purpose: `node --test` loads this file directly (no bundler).
import { hexOrEmpty, type ThemeId, type WallpaperConfig } from "./config.ts";

export type ThemeBlob = { color: string; /** Centre and radius in % of the screen width / height. */ x: number; y: number; r: number };

export type ThemeDef = {
  id: ThemeId;
  label: string;
  /** Vertical gradient, top to bottom. */
  stops: string[];
  /** Soft colour clouds over the gradient (the "mesh" look). */
  blobs?: ThemeBlob[];
  text: string;
  accent: string;
  /** Dark text on a light backdrop. */
  light?: boolean;
};

export const THEMES: Record<ThemeId, ThemeDef> = {
  midnight: { id: "midnight", label: "Midnight", stops: ["#070b14", "#1b1436", "#2a1a4a"], text: "#ffffff", accent: "#ff8a3d" },
  aurora: {
    id: "aurora",
    label: "Aurora",
    stops: ["#071018", "#0b1020"],
    blobs: [
      { color: "#1dd3b0", x: 55, y: 30, r: 70 },
      { color: "#7c3aed", x: 105, y: 62, r: 80 },
      { color: "#f472b6", x: 10, y: 88, r: 65 },
    ],
    text: "#ffffff",
    accent: "#5eead4",
  },
  ember: { id: "ember", label: "Ember", stops: ["#120806", "#3b160a", "#7a3414"], text: "#fff7ed", accent: "#ffb35c" },
  mono: { id: "mono", label: "Mono", stops: ["#000000", "#0b0b0b"], text: "#ffffff", accent: "#ffffff" },
  paper: { id: "paper", label: "Paper", stops: ["#f6f3ec", "#ebe5d8"], text: "#1c1a17", accent: "#d9480f", light: true },
  forest: { id: "forest", label: "Forest", stops: ["#04120d", "#0d2b20", "#1c4a38"], text: "#f0fdf4", accent: "#a3e635" },
  sunset: { id: "sunset", label: "Sunset", stops: ["#ff9a62", "#f76b8a", "#6b4fd8"], text: "#ffffff", accent: "#fff3c4" },
  photo: { id: "photo", label: "Your photo", stops: ["#1a1a1f", "#0b0b0e"], text: "#ffffff", accent: "#ffd166" },
};

export const THEME_LIST: ThemeDef[] = Object.values(THEMES);

/** `#rrggbb` + alpha as an rgba() string, which both the browser and satori accept. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hexOrEmpty(hex) || "#ffffff";
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Black or white, whichever reads better on `hex`. */
export function readableOn(hex: string): string {
  const h = hexOrEmpty(hex) || "#000000";
  const n = parseInt(h.slice(1), 16);
  const luma = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luma > 0.6 ? "#111111" : "#ffffff";
}

/** The colours a piece draws with. */
export type Palette = {
  text: string;
  /** Secondary text: labels and authors. */
  sub: string;
  accent: string;
  /** Text or marks on top of the accent colour. */
  onAccent: string;
  /** Unfilled cells and tracks. */
  dim: string;
  /** Card backgrounds. */
  card: string;
  light: boolean;
};

export function paletteFor(text: string, accent: string, light: boolean): Palette {
  return {
    text,
    sub: withAlpha(text, 0.62),
    accent,
    onAccent: readableOn(accent),
    dim: withAlpha(text, light ? 0.14 : 0.16),
    card: withAlpha(text, light ? 0.07 : 0.1),
    light,
  };
}

/** The theme's palette, with the user's accent if they set one. `textOverride` recolours a single piece. */
export function resolvePalette(config: Pick<WallpaperConfig, "theme" | "accent">, textOverride = ""): Palette {
  const theme = THEMES[config.theme] ?? THEMES.midnight;
  return paletteFor(hexOrEmpty(textOverride) || theme.text, hexOrEmpty(config.accent) || theme.accent, Boolean(theme.light));
}

export function themeGradient(theme: ThemeDef): string {
  return `linear-gradient(180deg, ${theme.stops.join(", ")})`;
}
