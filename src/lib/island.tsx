import type { CSSProperties, PointerEvent, ReactNode } from "react";
import type { IslandStyle, WallpaperConfig } from "./config";
import {
  arcPath,
  edgeBarLayout,
  islandHasQuote,
  islandItem,
  islandMetrics,
  islandWidgets,
  topPillCenter,
  type EdgeBarLayout,
  type IslandItem,
} from "./island-geometry";
import { NOISE_URI } from "./noise";
import { quoteOfTheDay } from "./quotes";
import type { LifeStats } from "./time";

/**
 * The island bar, drawn the same way by the PNG route (satori) and the editor preview (DOM).
 * Every div is `display: flex` because satori requires it. Glass in the PNG blurs a copy of the background
 * (like the Filter layer); the preview uses CSS backdrop-filter, which satori does not support.
 */

type Mode = "png" | "preview";

type Palette = { fill: string; label: string; track: string; icon: string };

const PALETTE: Record<IslandStyle, Palette> = {
  black: { fill: "#000000", label: "#ffffff", track: "rgba(255,255,255,0.16)", icon: "#ffffff" },
  glass: { fill: "rgba(255,255,255,0.18)", label: "#ffffff", track: "rgba(255,255,255,0.2)", icon: "#ffffff" },
  light: { fill: "#f4f4f4", label: "#111111", track: "rgba(0,0,0,0.1)", icon: "#111111" },
};

const BLUR_PX = 24;

function icon({ kind, c, s, color, frac }: { kind: "life" | "year" | "week"; c: number; s: number; color: string; frac: number }) {
  if (kind === "life") {
    const w = s * 0.5;
    const h = s * 0.62;
    const d = `M ${c - w / 2} ${c - h / 2} L ${c + w / 2} ${c - h / 2} L ${c} ${c} Z M ${c} ${c} L ${c + w / 2} ${c + h / 2} L ${c - w / 2} ${c + h / 2} Z`;
    return <path d={d} fill={color} />;
  }
  if (kind === "year") {
    const rays = Array.from({ length: 8 }).map((_, i) => {
      const a = (i * Math.PI) / 4;
      return <circle key={i} cx={c + Math.cos(a) * s * 0.31} cy={c + Math.sin(a) * s * 0.31} r={s * 0.045} fill={color} />;
    });
    return (
      <g>
        <circle cx={c} cy={c} r={s * 0.17} fill={color} />
        {rays}
      </g>
    );
  }
  const used = Math.round(frac * 7);
  const d = s * 0.12;
  const gap = s * 0.07;
  const dots = Array.from({ length: 7 }).map((_, i) => {
    const row = i < 4 ? 0 : 1;
    const col = row === 0 ? i : i - 4;
    const count = row === 0 ? 4 : 3;
    const rowW = count * d + (count - 1) * gap;
    const cx = c - rowW / 2 + col * (d + gap) + d / 2;
    const cy = c + (row === 0 ? -(d + gap) / 2 : (d + gap) / 2);
    return <circle key={i} cx={cx} cy={cy} r={d / 2} fill={color} fillOpacity={i < used ? 1 : 0.35} />;
  });
  return <g>{dots}</g>;
}

function Ring({ item, size, palette }: { item: Extract<IslandItem, { kind: "ring" }>; size: number; palette: Palette }) {
  const stroke = Math.max(2, size * 0.1);
  const r = (size - stroke) / 2;
  const c = size / 2;
  const arc = arcPath(c, c, r, item.frac);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={c} cy={c} r={r} fill="none" stroke={palette.track} strokeWidth={stroke} />
      {item.frac >= 0.9999 ? (
        <circle cx={c} cy={c} r={r} fill="none" stroke={item.color} strokeWidth={stroke} />
      ) : arc ? (
        <path d={arc} fill="none" stroke={item.color} strokeWidth={stroke} strokeLinecap="round" />
      ) : null}
      {/* Called, not rendered as <Icon />: satori only draws plain SVG elements inside an <svg>. */}
      {icon({ kind: item.icon, c, s: size * 0.62, color: palette.icon, frac: item.frac })}
    </svg>
  );
}

function Meter({
  item,
  length,
  thickness,
  vertical,
  palette,
}: {
  item: Extract<IslandItem, { kind: "meter" }>;
  length: number;
  thickness: number;
  vertical: boolean;
  palette: Palette;
}) {
  const gap = Math.max(2, thickness * 0.35);
  const seg = (length - gap * (item.segments - 1)) / item.segments;
  const w = vertical ? thickness : length;
  const h = vertical ? length : thickness;
  const rects = Array.from({ length: item.segments }).map((_, i) => {
    const lit = item.filled - i;
    const fill = lit >= 1 ? item.color : palette.track;
    const at = i * (seg + gap);
    return (
      <g key={i}>
        <rect
          x={vertical ? 0 : at}
          y={vertical ? at : 0}
          width={vertical ? thickness : seg}
          height={vertical ? seg : thickness}
          rx={Math.min(thickness, seg) * 0.3}
          fill={fill}
        />
        {lit > 0 && lit < 1 ? (
          <rect
            x={vertical ? 0 : at}
            y={vertical ? at : 0}
            width={vertical ? thickness : seg}
            height={vertical ? seg : thickness}
            rx={Math.min(thickness, seg) * 0.3}
            fill={item.color}
            fillOpacity={0.55}
          />
        ) : null}
      </g>
    );
  });
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      {rects}
    </svg>
  );
}

function ItemView({
  item,
  layout,
  palette,
  vertical,
}: {
  item: IslandItem;
  layout: { ring: number; font: number; length: number; depth: number };
  palette: Palette;
  vertical: boolean;
}) {
  const label = item.label ? (
    <div style={{ display: "flex", fontSize: layout.font, color: palette.label, marginTop: layout.font * 0.3, lineHeight: 1 }}>
      {item.label}
    </div>
  ) : null;
  const visual =
    item.kind === "ring" ? (
      <Ring item={item} size={layout.ring} palette={palette} />
    ) : (
      <Meter
        item={item}
        palette={palette}
        vertical={vertical}
        thickness={Math.round(layout.depth * 0.16)}
        length={Math.round(vertical ? layout.length - (item.label ? layout.font * 2 : layout.font) : layout.length * 0.8)}
      />
    );
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: vertical ? layout.depth : layout.length,
        height: vertical ? layout.length : layout.depth,
      }}
    >
      {visual}
      {label}
    </div>
  );
}

function innerRadius(edge: EdgeBarLayout["edge"], r: number): CSSProperties {
  if (edge === "right") return { borderTopLeftRadius: r, borderBottomLeftRadius: r };
  if (edge === "left") return { borderTopRightRadius: r, borderBottomRightRadius: r };
  return { borderTopLeftRadius: r, borderTopRightRadius: r };
}

function noiseLayer(mode: Mode, opacity: number): CSSProperties {
  return {
    display: "flex",
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    opacity,
    backgroundImage: mode === "png" ? `url(${NOISE_URI})` : "url(/demo/noise.svg)",
    backgroundSize: "180px 180px",
    ...(mode === "preview" ? { mixBlendMode: "overlay" as const } : {}),
  };
}

type IslandProps = {
  config: WallpaperConfig;
  stats: LifeStats;
  mode: Mode;
  /** PNG only: the background, re-drawn and blurred under a glass bar. Leave out on a flat colour or gradient. */
  background?: ReactNode;
  /** Preview only: makes the bar draggable and outlines it when selected. */
  interactive?: { onPointerDown: (event: PointerEvent<HTMLDivElement>) => void; active: boolean; selected: boolean };
};

function EdgeBar({ config, layout, items, mode, background, interactive }: IslandProps & { layout: EdgeBarLayout; items: IslandItem[] }) {
  const { island } = config;
  const palette = PALETTE[island.style];
  const { body, shape, metrics: m } = layout;
  const glass = island.style === "glass";
  const vertical = layout.edge !== "bottom";
  const bodyLocal = { left: body.x - shape.x, top: body.y - shape.y };
  const radius = m.depth / 2;

  return (
    <div
      data-island="bar"
      onPointerDown={interactive?.onPointerDown}
      className={interactive ? `touch-none ${interactive.active ? "cursor-grab" : "pointer-events-none"}` : undefined}
      style={{
        display: "flex",
        position: "absolute",
        left: shape.x,
        top: shape.y,
        width: shape.w,
        height: shape.h,
        ...(interactive?.selected ? { outline: "8px solid #fb923c", outlineOffset: 10, borderRadius: radius } : {}),
      }}
    >
      {glass ? (
        <div
          style={{
            display: "flex",
            position: "absolute",
            ...bodyLocal,
            width: body.w,
            height: body.h,
            overflow: "hidden",
            ...innerRadius(layout.edge, radius),
            ...(mode === "preview"
              ? { backdropFilter: `blur(${BLUR_PX}px)`, WebkitBackdropFilter: `blur(${BLUR_PX}px)` }
              : {}),
          }}
        >
          {mode === "png" && background ? (
            <div
              style={{
                display: "flex",
                position: "absolute",
                left: -body.x,
                top: -body.y,
                width: config.width,
                height: config.height,
                filter: `blur(${BLUR_PX}px)`,
              }}
            >
              {background}
            </div>
          ) : null}
        </div>
      ) : null}
      <svg
        width={shape.w}
        height={shape.h}
        viewBox={`0 0 ${shape.w} ${shape.h}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <path d={layout.path} fill={palette.fill} />
      </svg>
      {glass && island.noise > 0 ? (
        <div
          style={{
            display: "flex",
            position: "absolute",
            ...bodyLocal,
            width: body.w,
            height: body.h,
            overflow: "hidden",
            ...innerRadius(layout.edge, radius),
          }}
        >
          <div style={noiseLayer(mode, island.noise)} />
        </div>
      ) : null}
      <div
        style={{
          display: "flex",
          position: "absolute",
          ...bodyLocal,
          width: body.w,
          height: body.h,
          flexDirection: vertical ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {items.map((item) => (
          <ItemView
            key={item.id}
            item={item}
            vertical={vertical}
            palette={palette}
            layout={{ ring: m.ring, font: m.font, depth: m.depth, length: m.itemLength(item) }}
          />
        ))}
      </div>
    </div>
  );
}

function TopPill({ config, items, mode, interactive }: IslandProps & { items: IslandItem[] }) {
  const { island } = config;
  const palette = PALETTE[island.style];
  const m = islandMetrics(config.width, "top");
  const height = Math.round(m.depth * 0.82);
  const ring = Math.round(m.ring * 0.85);
  const center = topPillCenter(island.pos);
  return (
    <div
      style={{
        display: "flex",
        position: "absolute",
        top: Math.round(config.height * 0.21),
        left: `${center - 50}%`,
        width: "100%",
        justifyContent: "center",
      }}
      className={interactive ? "pointer-events-none" : undefined}
    >
      <div
        data-island="bar"
        onPointerDown={interactive?.onPointerDown}
        className={interactive ? `touch-none ${interactive.active ? "pointer-events-auto cursor-grab" : ""}` : undefined}
        style={{
          display: "flex",
          position: "relative",
          alignItems: "center",
          height,
          paddingLeft: m.pad * 2,
          paddingRight: m.pad * 2,
          borderRadius: height / 2,
          overflow: "hidden",
          backgroundColor: palette.fill,
          ...(mode === "preview" && island.style === "glass"
            ? { backdropFilter: `blur(${BLUR_PX}px)`, WebkitBackdropFilter: `blur(${BLUR_PX}px)` }
            : {}),
          ...(interactive?.selected ? { outline: "8px solid #fb923c", outlineOffset: 10 } : {}),
        }}
      >
        {island.style === "glass" && island.noise > 0 ? <div style={noiseLayer(mode, island.noise)} /> : null}
        {items.map((item, i) => (
          <div
            key={item.id}
            style={{ display: "flex", alignItems: "center", marginLeft: i === 0 ? 0 : m.pad * 2 }}
          >
            {item.kind === "ring" ? (
              <Ring item={item} size={ring} palette={palette} />
            ) : (
              <Meter item={item} palette={palette} vertical={false} thickness={Math.round(m.depth * 0.14)} length={Math.round(m.depth * 1.4)} />
            )}
            {item.label ? (
              <div style={{ display: "flex", fontSize: m.font * 1.05, color: palette.label, marginLeft: m.pad, lineHeight: 1 }}>
                {item.label}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function QuotePill({ config, stats, mode, below }: IslandProps & { below: number | null }) {
  const { island } = config;
  const palette = PALETTE[island.style];
  const q = quoteOfTheDay(stats.currentOngoingDayIndex);
  const m = islandMetrics(config.width, island.edge);
  const font = Math.round(config.width * 0.028);
  const place: CSSProperties =
    island.edge === "bottom" ? { bottom: m.depth + m.pad * 2 } : { top: below ?? Math.round(config.height * 0.21) };
  return (
    <div
      className={mode === "preview" ? "pointer-events-none" : undefined}
      style={{ display: "flex", position: "absolute", left: 0, width: "100%", justifyContent: "center", ...place }}
    >
      <div
        style={{
          display: "flex",
          position: "relative",
          maxWidth: Math.round(config.width * 0.86),
          padding: `${Math.round(font * 0.7)}px ${Math.round(font * 1.1)}px`,
          borderRadius: Math.round(font * 1.6),
          overflow: "hidden",
          backgroundColor: palette.fill,
          ...(mode === "preview" && island.style === "glass"
            ? { backdropFilter: `blur(${BLUR_PX}px)`, WebkitBackdropFilter: `blur(${BLUR_PX}px)` }
            : {}),
        }}
      >
        {island.style === "glass" && island.noise > 0 ? <div style={noiseLayer(mode, island.noise)} /> : null}
        <div style={{ display: "flex", fontSize: font * 1.6, color: palette.label, lineHeight: 1, marginRight: font * 0.5 }}>“</div>
        <div style={{ display: "flex", fontSize: font, color: palette.label, lineHeight: 1.35 }}>{q.text}</div>
      </div>
    </div>
  );
}

/** Everything the island bar draws: the bar (if any piece is in it) and the quote pill (if the quote is). */
export function IslandLayer(props: IslandProps) {
  const { config, stats } = props;
  const { island } = config;
  if (!island.on) return null;
  const items = islandWidgets(config.widgets)
    .map((w) => islandItem(w.id, stats, island.label))
    .filter((item): item is IslandItem => item !== null);
  const quote = islandHasQuote(config.widgets);
  if (!items.length && !quote) return null;

  const topBelow =
    island.edge === "top" && items.length
      ? Math.round(config.height * 0.21 + islandMetrics(config.width, "top").depth * 0.82 + config.width * 0.03)
      : null;

  return (
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: "100%", height: "100%" }} className={props.interactive ? "pointer-events-none" : undefined}>
      {items.length && island.edge === "top" ? <TopPill {...props} items={items} /> : null}
      {items.length && island.edge !== "top" ? (
        <div className={props.interactive ? "pointer-events-auto" : undefined} style={{ display: "flex" }}>
          <EdgeBar
            {...props}
            items={items}
            layout={edgeBarLayout(island.edge, island.pos, config.width, config.height, items)}
          />
        </div>
      ) : null}
      {quote ? <QuotePill {...props} below={topBelow} /> : null}
    </div>
  );
}
