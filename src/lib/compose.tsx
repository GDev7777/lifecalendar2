import type { CSSProperties, ReactNode } from "react";
import type { PlacedWidget, WallpaperConfig } from "./config";
import { IslandLayer } from "./island";
import { NOISE_URI } from "./noise";
import { pickQuote, plainQuote } from "./quotes";
import { resolvePalette, THEMES, themeGradient, withAlpha } from "./themes";
import type { LifeStats } from "./time";
import { WidgetBody, type PieceData } from "./widgets";

/** One point of a 393-point-wide iPhone, in wallpaper pixels. Pieces are drawn in this unit. */
export function unit(config: Pick<WallpaperConfig, "width">): number {
  return config.width / 393;
}

function isImageBg(bg: string): boolean {
  return /^(https?:|data:)/i.test(bg);
}

/** True when the wallpaper shows the uploaded photo (the photo theme with a photo to show). */
export function showsPhoto(config: Pick<WallpaperConfig, "theme" | "bg">): boolean {
  return config.theme === "photo" && isImageBg(config.bg);
}

/**
 * The backdrop: the theme's gradient (plus its colour clouds), or the user's photo with a dimming wash.
 * `photoSrc` lets the editor pass a cache-busted URL. Drawn by both satori and the browser.
 */
export function Backdrop({ config, photoSrc, dim = true }: { config: WallpaperConfig; photoSrc?: string; dim?: boolean }) {
  const fill: CSSProperties = { display: "flex", position: "absolute", left: 0, top: 0, width: "100%", height: "100%" };
  if (showsPhoto(config)) {
    return (
      <div style={fill}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoSrc ?? config.bg}
          alt=""
          width={config.width}
          height={config.height}
          draggable={false}
          style={{
            position: "absolute",
            width: `${config.bgScale * 100}%`,
            height: `${config.bgScale * 100}%`,
            left: `${config.bgX - config.bgScale * 50}%`,
            top: `${config.bgY - config.bgScale * 50}%`,
            objectFit: "cover",
          }}
        />
        {dim && config.photoDim > 0 ? <div style={{ ...fill, backgroundColor: `rgba(0,0,0,${config.photoDim})` }} /> : null}
      </div>
    );
  }
  const theme = THEMES[config.theme] ?? THEMES.midnight;
  return (
    <div style={{ ...fill, backgroundImage: themeGradient(theme), overflow: "hidden" }}>
      {(theme.blobs ?? []).map((blob, i) => {
        const size = (blob.r * 2 * config.width) / 100;
        return (
          <div
            key={i}
            style={{
              display: "flex",
              position: "absolute",
              width: size,
              height: size,
              left: (blob.x * config.width) / 100 - size / 2,
              top: (blob.y * config.height) / 100 - size / 2,
              backgroundImage: `radial-gradient(circle, ${withAlpha(blob.color, 0.6)} 0%, ${withAlpha(blob.color, 0)} 68%)`,
            }}
          />
        );
      })}
    </div>
  );
}

function GlassFilter({ config }: { config: WallpaperConfig }) {
  const { glass } = config;
  const blur = 10 + glass.opacity * 20;
  return (
    <div
      style={{
        display: "flex",
        position: "absolute",
        left: `${glass.x}%`,
        top: `${glass.y}%`,
        width: `${glass.w}%`,
        height: `${glass.h}%`,
        borderRadius: glass.radius,
        overflow: "hidden",
      }}
    >
      {showsPhoto(config) ? (
        // Blurring a flat colour or linear gradient changes nothing, and resvg seams gradient patterns under a filter.
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: `${-(glass.x / glass.w) * 100}%`,
            top: `${-(glass.y / glass.h) * 100}%`,
            width: `${(100 / glass.w) * 100}%`,
            height: `${(100 / glass.h) * 100}%`,
            filter: `blur(${blur}px)`,
          }}
        >
          <Backdrop config={config} />
        </div>
      ) : null}
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          borderRadius: glass.radius,
          backgroundColor: `rgba(255,255,255,${glass.opacity * 0.18})`,
          boxShadow: "inset 0 0 0 3px rgba(255,255,255,0.28)",
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          opacity: glass.noise,
          backgroundImage: `url(${NOISE_URI})`,
          backgroundSize: "180px 180px",
        }}
      />
    </div>
  );
}

/** What the text-like pieces say today. */
export function pieceData(config: WallpaperConfig, stats: LifeStats): PieceData {
  return { quote: pickQuote(config.quotes, stats.currentOngoingDayIndex), quoteStyle: config.quoteStyle, goals: config.goals, rings: config.rings, text: config.text };
}

/** Soft shadow for text on dark or photo backdrops; none on the light theme, where it only smudges. */
export function textShadowFor(config: WallpaperConfig): string | undefined {
  if (!config.textShadow || THEMES[config.theme]?.light) return undefined;
  const u = unit(config);
  return `0 ${Math.round(2 * u)}px ${Math.round(10 * u)}px rgba(0,0,0,0.45)`;
}

/**
 * Where a piece sits. `x` is the piece's left edge, centre or right edge (per `align`), so a centred piece
 * stays centred whatever its width. A full-width row does the anchoring, because satori has no
 * percentage translate; the inner box carries the scale and opacity.
 */
export function pieceRowStyle(widget: PlacedWidget): CSSProperties {
  const left = widget.align === "center" ? widget.x - 50 : widget.align === "right" ? widget.x - 100 : widget.x;
  return {
    display: "flex",
    position: "absolute",
    left: `${left}%`,
    top: `${widget.y}%`,
    width: "100%",
    justifyContent: widget.align === "center" ? "center" : widget.align === "right" ? "flex-end" : "flex-start",
  };
}

export function pieceBoxStyle(widget: PlacedWidget): CSSProperties {
  return {
    display: "flex",
    transform: `scale(${widget.size})`,
    transformOrigin: widget.align === "center" ? "top center" : widget.align === "right" ? "top right" : "top left",
    opacity: widget.opacity,
  };
}

export function PieceContent({ widget, config, stats, data }: { widget: PlacedWidget; config: WallpaperConfig; stats: LifeStats; data: PieceData }) {
  return (
    <WidgetBody
      id={widget.id}
      variant={widget.variant}
      stats={stats}
      p={resolvePalette(config, widget.color)}
      u={unit(config)}
      align={widget.align}
      shadow={textShadowFor(config)}
      data={data}
    />
  );
}

export function ComposedWallpaper({
  config,
  stats,
  children,
}: {
  config: WallpaperConfig;
  stats: LifeStats;
  children?: ReactNode;
}) {
  const layers = [...config.widgets].sort((a, b) => a.z - b.z);
  const data = pieceData(config, stats);

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        backgroundColor: "#111111",
        fontFamily: "Geist, sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <Backdrop config={config} />
      {config.glass.on ? <GlassFilter config={config} /> : null}
      {layers.map((widget) => (
        <div key={widget.id} style={pieceRowStyle(widget)}>
          <div style={pieceBoxStyle(widget)}>
            <PieceContent widget={widget} config={config} stats={stats} data={data} />
          </div>
        </div>
      ))}
      <IslandLayer
        config={config}
        stats={stats}
        mode="png"
        quote={plainQuote(data.quote.text)}
        background={showsPhoto(config) ? <Backdrop config={config} /> : undefined}
      />
      {children}
    </div>
  );
}
