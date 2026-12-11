import type { CSSProperties, PointerEvent, ReactNode } from "react";
import type { IslandStyle, RingKind, WallpaperConfig } from "./config";
import {
  arcBetween,
  edgeBarLayout,
  islandItems,
  islandMetrics,
  topPillCenter,
  type EdgeBarLayout,
  type IslandItem,
} from "./island-geometry";
import { NOISE_URI } from "./noise";
import { resolvePalette } from "./themes";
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

/** The small picture inside a ring. Plain SVG elements only: satori draws nothing else inside an <svg>. */
function icon({ kind, c, s, color, weekDay }: { kind: RingKind; c: number; s: number; color: string; weekDay: number }) {
  if (kind === "life") {
    // Hourglass: two caps, a faint glass, sand running out above and piling up below.
    const w = s * 0.46;
    const h = s * 0.6;
    const cap = s * 0.07;
    const neck = s * 0.05;
    const glass = `M ${c - w / 2} ${c - h / 2} L ${c + w / 2} ${c - h / 2} L ${c + neck} ${c} L ${c + w / 2} ${c + h / 2} L ${c - w / 2} ${c + h / 2} L ${c - neck} ${c} Z`;
    const top = `M ${c - w * 0.3} ${c - h * 0.2} L ${c + w * 0.3} ${c - h * 0.2} L ${c} ${c} Z`;
    const pile = `M ${c - w / 2} ${c + h / 2} L ${c + w / 2} ${c + h / 2} L ${c + w * 0.22} ${c + h * 0.24} L ${c - w * 0.22} ${c + h * 0.24} Z`;
    return (
      <g>
        <rect x={c - w / 2 - s * 0.04} y={c - h / 2 - cap} width={w + s * 0.08} height={cap} rx={cap / 2} fill={color} />
        <rect x={c - w / 2 - s * 0.04} y={c + h / 2} width={w + s * 0.08} height={cap} rx={cap / 2} fill={color} />
        <path d={glass} fill={color} fillOpacity={0.35} />
        <path d={top} fill={color} />
        <path d={pile} fill={color} />
      </g>
    );
  }
  if (kind === "year") {
    // Calendar page: header band, two binder tabs, a small grid of days.
    const w = s * 0.6;
    const h = s * 0.56;
    const x = c - w / 2;
    const y = c - h / 2 + s * 0.03;
    const r = s * 0.1;
    const dot = s * 0.085;
    const gx = (w - s * 0.16 - dot * 3) / 2;
    const tab = s * 0.07;
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} rx={r} fill={color} fillOpacity={0.25} />
        <rect x={x} y={y} width={w} height={h * 0.3} rx={r} fill={color} />
        <rect x={x} y={y + h * 0.15} width={w} height={h * 0.15} fill={color} />
        <rect x={x + w * 0.22} y={y - tab} width={tab} height={tab * 2} rx={tab / 2} fill={color} />
        <rect x={x + w * 0.78 - tab} y={y - tab} width={tab} height={tab * 2} rx={tab / 2} fill={color} />
        {Array.from({ length: 6 }).map((_, i) => (
          <rect key={i} x={x + s * 0.08 + (i % 3) * (dot + gx)} y={y + h * 0.42 + Math.floor(i / 3) * (dot + s * 0.07)} width={dot} height={dot} rx={dot * 0.3} fill={color} />
        ))}
      </g>
    );
  }
  if (kind === "week") {
    // Seven day bars, Monday first: today is the tall one, the days still to come are faint.
    const bw = s * 0.06;
    const gap = s * 0.035;
    const total = 7 * bw + 6 * gap;
    const h = s * 0.5;
    return (
      <g>
        {Array.from({ length: 7 }).map((_, i) => {
          const bh = i === weekDay ? h : h * 0.62;
          return <rect key={i} x={c - total / 2 + i * (bw + gap)} y={c + h / 2 - bh} width={bw} height={bh} rx={bw / 2} fill={color} fillOpacity={i <= weekDay ? 1 : 0.35} />;
        })}
      </g>
    );
  }
  // Goal: a flag on a pole.
  const x = c - s * 0.2;
  const y = c - s * 0.3;
  const flag = `M ${x + s * 0.07} ${y + s * 0.03} L ${x + s * 0.5} ${y + s * 0.03} L ${x + s * 0.4} ${y + s * 0.17} L ${x + s * 0.5} ${y + s * 0.31} L ${x + s * 0.07} ${y + s * 0.31} Z`;
  return (
    <g>
      <rect x={x} y={y} width={s * 0.07} height={s * 0.62} rx={s * 0.035} fill={color} />
      <path d={flag} fill={color} />
    </g>
  );
}

function Ring({ item, size, palette }: { item: Extract<IslandItem, { kind: "ring" }>; size: number; palette: Palette }) {
  const stroke = Math.max(2, size * 0.1);
  const r = (size - stroke) / 2;
  const c = size / 2;
  const full = item.to - item.from >= 0.9999;
  const arc = arcBetween(c, c, r, item.from, item.to);
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <circle cx={c} cy={c} r={r} fill="none" stroke={palette.track} strokeWidth={stroke} />
        {full ? (
          <circle cx={c} cy={c} r={r} fill="none" stroke={item.color} strokeWidth={stroke} />
        ) : arc ? (
          <path d={arc} fill="none" stroke={item.color} strokeWidth={stroke} strokeLinecap="round" />
        ) : null}
        {/* Called, not rendered as <Icon />: satori only draws plain SVG elements inside an <svg>. */}
        {item.center ? null : icon({ kind: item.icon, c, s: size * 0.62, color: palette.icon, weekDay: item.weekDay })}
      </svg>
      {item.center ? (
        <div style={{ display: "flex", fontSize: size * (item.center.length > 3 ? 0.24 : 0.3), fontWeight: 600, color: palette.label, lineHeight: 1 }}>{item.center}</div>
      ) : null}
    </div>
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
  /** The quote of the day, for the quote pill. */
  quote: string;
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
  // With many items the pill would run off the screen, so it shrinks to fit.
  const wide = items.reduce((sum, item) => sum + (item.kind === "ring" ? ring : m.depth * 1.4) + (item.label ? m.pad + item.label.length * m.font * 0.66 : 0), 0) + m.pad * 2 * (items.length + 1);
  const fit = Math.min(1, (config.width * 0.94) / Math.max(1, wide));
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
          flexShrink: 0,
          ...(fit < 1 ? { transform: `scale(${fit.toFixed(3)})`, transformOrigin: "top center" } : {}),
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

function QuotePill({ config, mode, quote, below }: IslandProps & { below: number | null }) {
  const { island } = config;
  const palette = PALETTE[island.style];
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
        <div style={{ display: "flex", fontSize: font, color: palette.label, lineHeight: 1.35 }}>{quote}</div>
      </div>
    </div>
  );
}

/** Everything the island bar draws: the bar (if any piece is in it) and the quote pill (if the quote is). */
export function IslandLayer(props: IslandProps) {
  const { config, stats } = props;
  const { island } = config;
  if (!island.on) return null;
  const items = islandItems(config, stats, resolvePalette(config).accent);
  const quote = island.quote;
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
