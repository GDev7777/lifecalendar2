import type { CSSProperties, ReactNode } from "react";
import type { Countdown, PieceAlign, WidgetId } from "./config";
import { arcPath } from "./island-geometry";
import type { Quote } from "./quotes";
import type { Palette } from "./themes";
import { dateParts, daysBetween, MONTHS, WEEKDAYS, type LifeStats } from "./time";

/**
 * The pieces drawn on the wallpaper. The PNG route (satori) and the editor preview (DOM) render these same
 * components, so every div is `display: flex` (satori requires it) and SVGs hold plain elements only.
 * Sizes are in `u`, one point of a 393-point-wide iPhone, so a design looks the same on every screen size.
 */

export type PieceData = { quote: Quote; countdown: Countdown; text: string };

type PieceProps = {
  variant: string;
  stats: LifeStats;
  p: Palette;
  u: number;
  align: PieceAlign;
  /** CSS text-shadow for text on a photo, or undefined. */
  shadow?: string;
  data: PieceData;
};

/** satori crashes on `textShadow: undefined`, so the key is only present when there is a shadow. */
const sh = (shadow: string | undefined): CSSProperties => (shadow ? { textShadow: shadow } : {});
const cross = (align: PieceAlign) => (align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center");
const textAlign = (align: PieceAlign) => align;

function Stack({ align, children, style }: { align: PieceAlign; children: ReactNode; style?: CSSProperties }) {
  return <div style={{ display: "flex", flexDirection: "column", alignItems: cross(align), ...style }}>{children}</div>;
}

/** Small spaced-out caption under a number. */
function Caption({ children, color, u, shadow, top = 10 }: { children: string; color: string; u: number; shadow?: string; top?: number }) {
  return (
    <div style={{ display: "flex", fontSize: 11 * u, letterSpacing: 2.4 * u, color, marginTop: top * u, lineHeight: 1, ...sh(shadow) }}>
      {children}
    </div>
  );
}

function BigNumber({ children, size, color, u, shadow }: { children: string; size: number; color: string; u: number; shadow?: string }) {
  return (
    <div style={{ display: "flex", fontSize: size * u, fontWeight: 600, letterSpacing: -size * 0.025 * u, color, lineHeight: 1, ...sh(shadow) }}>
      {children}
    </div>
  );
}

function Hero({ n, caption, p, u, align, shadow }: { n: string; caption: string; p: Palette; u: number; align: PieceAlign; shadow?: string }) {
  return (
    <Stack align={align}>
      <BigNumber size={60} color={p.text} u={u} shadow={shadow}>{n}</BigNumber>
      <Caption color={p.sub} u={u} shadow={shadow}>{caption}</Caption>
    </Stack>
  );
}

function Ring({ frac, mid, caption, p, u, shadow }: { frac: number; mid: string; caption: string; p: Palette; u: number; shadow?: string }) {
  const d = 112 * u;
  const stroke = 8 * u;
  const r = (d - stroke) / 2;
  const c = d / 2;
  const arc = arcPath(c, c, r, frac);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", position: "relative", width: d, height: d, alignItems: "center", justifyContent: "center" }}>
        <svg width={d} height={d} viewBox={`0 0 ${d} ${d}`} style={{ position: "absolute", left: 0, top: 0 }}>
          <circle cx={c} cy={c} r={r} fill="none" stroke={p.dim} strokeWidth={stroke} />
          {frac >= 0.9999 ? (
            <circle cx={c} cy={c} r={r} fill="none" stroke={p.accent} strokeWidth={stroke} />
          ) : arc ? (
            <path d={arc} fill="none" stroke={p.accent} strokeWidth={stroke} strokeLinecap="round" />
          ) : null}
        </svg>
        <div style={{ display: "flex", fontSize: 26 * u, fontWeight: 600, color: p.text, lineHeight: 1, ...sh(shadow) }}>{mid}</div>
      </div>
      <Caption color={p.sub} u={u} shadow={shadow} top={12}>{caption}</Caption>
    </div>
  );
}

function Bar({ frac, left, right, p, u, shadow, width = 260 }: { frac: number; left: string; right: string; p: Palette; u: number; shadow?: string; width?: number }) {
  const f = Math.max(0, Math.min(1, frac));
  return (
    <div style={{ display: "flex", flexDirection: "column", width: width * u }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 * u, lineHeight: 1, marginBottom: 9 * u, ...sh(shadow) }}>
        <div style={{ display: "flex", color: p.sub }}>{left}</div>
        <div style={{ display: "flex", color: p.text }}>{right}</div>
      </div>
      <div style={{ display: "flex", width: "100%", height: 8 * u, borderRadius: 4 * u, backgroundColor: p.dim }}>
        <div style={{ display: "flex", width: `${f * 100}%`, height: "100%", borderRadius: 4 * u, backgroundColor: p.accent }} />
      </div>
    </div>
  );
}

function used(stats: LifeStats): number {
  return Math.max(0, Math.min(1, stats.daysLived / Math.max(1, stats.totalDaysInLife)));
}

function yearUsed(stats: LifeStats): number {
  return Math.max(0, Math.min(1, 1 - stats.daysLeftThisYear / Math.max(1, stats.daysInCurrentYear)));
}

function DaysLife({ variant, stats, p, u, align, shadow }: PieceProps) {
  const n = stats.daysLeft.toLocaleString("en-US");
  const pct = `${Math.round(used(stats) * 100)}%`;
  if (variant === "ring") return <Ring frac={used(stats)} mid={pct} caption="OF LIFE USED" p={p} u={u} shadow={shadow} />;
  if (variant === "bar") return <Bar frac={used(stats)} left="Life" right={`${n} days left`} p={p} u={u} shadow={shadow} />;
  return <Hero n={n} caption="DAYS LEFT" p={p} u={u} align={align} shadow={shadow} />;
}

function LifeGrid({ variant, stats, p, u }: PieceProps) {
  const years = Math.max(1, Math.round(stats.life));
  const age = Math.max(0, stats.age);

  if (variant === "decades") {
    const count = Math.ceil(years / 10);
    const bw = 24 * u;
    const bh = 74 * u;
    const gap = 9 * u;
    const width = count * bw + (count - 1) * gap;
    const bars = Array.from({ length: count }).map((_, i) => {
      const fill = Math.max(0, Math.min(1, (age - i * 10) / 10));
      const x = i * (bw + gap);
      return (
        <g key={i}>
          <rect x={x} y={0} width={bw} height={bh} rx={6 * u} fill={p.dim} />
          {fill > 0 ? <rect x={x} y={bh * (1 - fill)} width={bw} height={bh * fill} rx={6 * u} fill={fill < 1 ? p.accent : p.text} /> : null}
        </g>
      );
    });
    return (
      <div style={{ display: "flex" }}>
        <svg width={width} height={bh} viewBox={`0 0 ${width} ${bh}`}>{bars}</svg>
      </div>
    );
  }

  const round = variant === "dots";
  const cols = 16;
  const size = 15 * u;
  const gap = 5 * u;
  const rows = Math.ceil(years / cols);
  const width = cols * size + (cols - 1) * gap;
  const height = rows * size + (rows - 1) * gap;
  const cells = Array.from({ length: years }).map((_, i) => {
    const x = (i % cols) * (size + gap);
    const y = Math.floor(i / cols) * (size + gap);
    const fill = i < age ? p.text : i === age ? p.accent : p.dim;
    return <rect key={i} x={x} y={y} width={size} height={size} rx={round ? size / 2 : size * 0.28} fill={fill} />;
  });
  return (
    <div style={{ display: "flex" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>{cells}</svg>
    </div>
  );
}

function DaysYear({ variant, stats, p, u, align, shadow }: PieceProps) {
  const n = stats.daysLeftThisYear.toLocaleString("en-US");
  if (variant === "bar") {
    return <Bar frac={yearUsed(stats)} left={String(dateParts(stats.today).year)} right={`${Math.round(yearUsed(stats) * 100)}%`} p={p} u={u} shadow={shadow} />;
  }
  return <Hero n={n} caption="DAYS LEFT THIS YEAR" p={p} u={u} align={align} shadow={shadow} />;
}

function YearGrid({ variant, stats, p, u }: PieceProps) {
  const total = stats.daysInCurrentYear;
  const today = stats.currentOngoingDayIndex;

  if (variant === "months") {
    const lens = [31, total === 366 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const bw = 18 * u;
    const bh = 46 * u;
    const gap = 6 * u;
    const width = 12 * bw + 11 * gap;
    let start = 0;
    const bars = lens.map((len, i) => {
      const done = Math.max(0, Math.min(1, (today + 1 - start) / len));
      start += len;
      const x = i * (bw + gap);
      return (
        <g key={i}>
          <rect x={x} y={0} width={bw} height={bh} rx={5 * u} fill={p.dim} />
          {done > 0 ? <rect x={x} y={bh * (1 - done)} width={bw} height={bh * done} rx={5 * u} fill={done < 1 ? p.accent : p.text} fillOpacity={done < 1 ? 1 : 0.9} /> : null}
        </g>
      );
    });
    return (
      <div style={{ display: "flex" }}>
        <svg width={width} height={bh} viewBox={`0 0 ${width} ${bh}`}>{bars}</svg>
      </div>
    );
  }

  // 53 weeks x 7 days, like a contribution graph.
  const size = 5 * u;
  const gap = 1.5 * u;
  const cols = Math.ceil(total / 7);
  const width = cols * size + (cols - 1) * gap;
  const height = 7 * size + 6 * gap;
  const cells = Array.from({ length: total }).map((_, i) => {
    const x = Math.floor(i / 7) * (size + gap);
    const y = (i % 7) * (size + gap);
    const fill = i < today ? p.text : i === today ? p.accent : p.dim;
    return <rect key={i} x={x} y={y} width={size} height={size} rx={1.2 * u} fill={fill} fillOpacity={i < today ? 0.85 : 1} />;
  });
  return (
    <div style={{ display: "flex" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>{cells}</svg>
    </div>
  );
}

function DaysWeek({ variant, stats, p, u, align, shadow }: PieceProps) {
  const today = stats.weekDayIndex;
  if (variant === "count") {
    return <Hero n={String(stats.daysLeftThisWeek)} caption="DAYS LEFT THIS WEEK" p={p} u={u} align={align} shadow={shadow} />;
  }
  if (variant === "dots") {
    const d = 22 * u;
    return (
      <div style={{ display: "flex" }}>
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            style={{ display: "flex", width: d, height: d, borderRadius: d / 2, marginLeft: i ? 10 * u : 0, backgroundColor: i < today ? p.text : i === today ? p.accent : p.dim }}
          />
        ))}
      </div>
    );
  }
  return (
    <div style={{ display: "flex" }}>
      {["M", "T", "W", "T", "F", "S", "S"].map((letter, i) => {
        const isToday = i === today;
        const past = i < today;
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 38 * u,
              height: 50 * u,
              marginLeft: i ? 8 * u : 0,
              borderRadius: 12 * u,
              fontSize: 13 * u,
              color: isToday ? p.onAccent : past ? p.sub : p.text,
              backgroundColor: isToday ? p.accent : past ? p.card : "transparent",
              // satori cannot parse `border: none`, so every pill has a border and only its colour changes.
              border: `${Math.max(1, Math.round(u))}px solid ${isToday || past ? "transparent" : p.dim}`,
            }}
          >
            {letter}
          </div>
        );
      })}
    </div>
  );
}

function Today({ variant, stats, p, u, align, shadow }: PieceProps) {
  const { month, day } = dateParts(stats.today);
  const weekday = WEEKDAYS[stats.weekDayIndex] ?? WEEKDAYS[0];
  if (variant === "compact") {
    return (
      <Stack align={align}>
        <div style={{ display: "flex", fontSize: 13 * u, letterSpacing: 3 * u, color: p.text, lineHeight: 1, ...sh(shadow) }}>
          {`${weekday.slice(0, 3)} ${day} ${MONTHS[month].slice(0, 3)}`.toUpperCase()}
        </div>
        <div style={{ display: "flex", width: 40 * u, height: 2 * u, marginTop: 10 * u, borderRadius: u, backgroundColor: p.accent }} />
      </Stack>
    );
  }
  return (
    <Stack align={align}>
      <BigNumber size={44} color={p.text} u={u} shadow={shadow}>{weekday}</BigNumber>
      <div style={{ display: "flex", fontSize: 13 * u, color: p.sub, marginTop: 10 * u, lineHeight: 1, ...sh(shadow) }}>
        {`${day} ${MONTHS[month]}  ·  day ${stats.currentOngoingDayIndex + 1} of ${stats.daysInCurrentYear}`}
      </div>
    </Stack>
  );
}

/** "23" + "days until" / "today" / "days since", for a countdown date. */
export function countdownParts(countdown: Countdown, today: string): { n: string; phrase: string; label: string } {
  const label = countdown.label || "your date";
  if (!countdown.date) return { n: "–", phrase: "set a date for", label };
  const days = daysBetween(today, countdown.date);
  if (!Number.isFinite(days)) return { n: "–", phrase: "set a date for", label };
  if (days === 0) return { n: "0", phrase: "today is", label };
  const abs = Math.abs(days).toLocaleString("en-US");
  return { n: abs, phrase: `${Math.abs(days) === 1 ? "day" : "days"} ${days > 0 ? "until" : "since"}`, label };
}

function CountdownPiece({ variant, stats, p, u, align, shadow, data }: PieceProps) {
  const { n, phrase, label } = countdownParts(data.countdown, stats.today);
  if (variant === "line") {
    return (
      <Stack align={align}>
        <div style={{ display: "flex", fontSize: 16 * u, color: p.text, lineHeight: 1.2, ...sh(shadow) }}>{`${n} ${phrase} ${label}`}</div>
      </Stack>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "center", padding: `${14 * u}px ${20 * u}px`, minWidth: 220 * u, borderRadius: 20 * u, backgroundColor: p.card }}>
      <div style={{ display: "flex", fontSize: 40 * u, fontWeight: 600, color: p.accent, lineHeight: 1 }}>{n}</div>
      <div style={{ display: "flex", flexDirection: "column", marginLeft: 14 * u }}>
        <div style={{ display: "flex", fontSize: 12 * u, color: p.sub, lineHeight: 1.2 }}>{phrase}</div>
        <div style={{ display: "flex", fontSize: 17 * u, color: p.text, lineHeight: 1.25, marginTop: 2 * u }}>{label}</div>
      </div>
    </div>
  );
}

function TextPiece({ variant, p, u, align, shadow, data }: PieceProps) {
  const value = data.text || "Your text";
  if (variant === "caps") {
    return (
      <Stack align={align}>
        <div style={{ display: "flex", fontSize: 14 * u, letterSpacing: 4 * u, color: p.text, lineHeight: 1.3, maxWidth: 340 * u, textAlign: textAlign(align), ...sh(shadow) }}>
          {value.toUpperCase()}
        </div>
      </Stack>
    );
  }
  return (
    <Stack align={align}>
      <div style={{ display: "flex", fontSize: 28 * u, fontWeight: 600, letterSpacing: -0.5 * u, color: p.text, lineHeight: 1.15, maxWidth: 340 * u, textAlign: textAlign(align), ...sh(shadow) }}>
        {value}
      </div>
    </Stack>
  );
}

function QuotePiece({ variant, p, u, align, shadow, data }: PieceProps) {
  const q = data.quote;
  if (variant === "card") {
    return (
      <div style={{ display: "flex", width: 300 * u, padding: `${18 * u}px ${18 * u}px`, borderRadius: 20 * u, backgroundColor: p.card }}>
        <div style={{ display: "flex", width: 3 * u, borderRadius: 2 * u, backgroundColor: p.accent, marginRight: 12 * u }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 15 * u, color: p.text, lineHeight: 1.4 }}>{q.text}</div>
          {q.author ? <div style={{ display: "flex", fontSize: 11 * u, color: p.sub, marginTop: 6 * u }}>{`— ${q.author}`}</div> : null}
        </div>
      </div>
    );
  }
  if (variant === "minimal") {
    return (
      <div style={{ display: "flex", flexDirection: "column", width: 300 * u }}>
        <div style={{ display: "flex", fontSize: 48 * u, color: p.accent, lineHeight: 0.8, height: 30 * u, ...sh(shadow) }}>“</div>
        <div style={{ display: "flex", fontSize: 19 * u, color: p.text, lineHeight: 1.35, ...sh(shadow) }}>{q.text}</div>
      </div>
    );
  }
  return (
    <Stack align={align} style={{ width: 300 * u }}>
      <div style={{ display: "flex", fontSize: 17 * u, color: p.text, lineHeight: 1.4, textAlign: textAlign(align), ...sh(shadow) }}>{q.text}</div>
      {q.author ? (
        <div style={{ display: "flex", fontSize: 10 * u, letterSpacing: 2.2 * u, color: p.sub, marginTop: 10 * u, ...sh(shadow) }}>{q.author.toUpperCase()}</div>
      ) : null}
    </Stack>
  );
}

export function WidgetBody({ id, ...props }: PieceProps & { id: WidgetId }) {
  switch (id) {
    case "daysLife":
      return <DaysLife {...props} />;
    case "gridLife":
      return <LifeGrid {...props} />;
    case "daysYear":
      return <DaysYear {...props} />;
    case "gridYear":
      return <YearGrid {...props} />;
    case "daysWeek":
      return <DaysWeek {...props} />;
    case "today":
      return <Today {...props} />;
    case "countdown":
      return <CountdownPiece {...props} />;
    case "text":
      return <TextPiece {...props} />;
    case "quote":
      return <QuotePiece {...props} />;
  }
}
