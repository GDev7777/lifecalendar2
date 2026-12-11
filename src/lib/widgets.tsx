import type { CSSProperties, ReactNode } from "react";
import { goalIndex, type Goal, type PieceAlign, type QuoteStyle, type RingSettings, type WidgetId } from "./config";
import { arcBetween } from "./island-geometry";
import { emphasisWords, plainQuote, quoteLines, type Quote } from "./quotes";
import { goalLeft, goalState, goalText, ringArc, ringColor, shortDate } from "./rings";
import type { Palette } from "./themes";
import { dateParts, MONTHS, WEEKDAYS, type LifeStats } from "./time";

/**
 * The pieces drawn on the wallpaper. The PNG route (satori) and the editor preview (DOM) render these same
 * components, so every div is `display: flex` (satori requires it) and SVGs hold plain elements only.
 * Sizes are in `u`, one point of a 393-point-wide iPhone, so a design looks the same on every screen size.
 */

export type PieceData = { quote: Quote; quoteStyle: QuoteStyle; goals: Goal[]; rings: RingSettings; text: string };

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

/** A ring with a figure inside. `from`/`to` are fractions of a turn clockwise from 12 o'clock. */
function Ring({ from, to, color, mid, caption, p, u, shadow }: { from: number; to: number; color: string; mid: string; caption: string; p: Palette; u: number; shadow?: string }) {
  const d = 112 * u;
  const stroke = 8 * u;
  const r = (d - stroke) / 2;
  const c = d / 2;
  const arc = arcBetween(c, c, r, from, to);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", position: "relative", width: d, height: d, alignItems: "center", justifyContent: "center" }}>
        <svg width={d} height={d} viewBox={`0 0 ${d} ${d}`} style={{ position: "absolute", left: 0, top: 0 }}>
          <circle cx={c} cy={c} r={r} fill="none" stroke={p.dim} strokeWidth={stroke} />
          {to - from >= 0.9999 ? (
            <circle cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={stroke} />
          ) : arc ? (
            <path d={arc} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
          ) : null}
        </svg>
        <div style={{ display: "flex", fontSize: (mid.length > 5 ? 18 : mid.length > 3 ? 22 : 30) * u, fontWeight: 600, color: p.text, lineHeight: 1, ...sh(shadow) }}>{mid}</div>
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

function DaysLife({ variant, stats, p, u, align, shadow, data }: PieceProps) {
  const n = stats.daysLeft.toLocaleString("en-US");
  if (variant === "ring") {
    // Ring, figure and colour all describe the same thing: the time left, or the time used.
    const left = 1 - used(stats);
    const showUsed = data.rings.show === "used";
    return (
      <Ring
        {...ringArc(data.rings, left)}
        color={ringColor(data.rings, "life", left, p.accent)}
        mid={`${Math.round((showUsed ? 1 - left : left) * 100)}%`}
        caption={showUsed ? "OF LIFE USED" : "OF LIFE LEFT"}
        p={p}
        u={u}
        shadow={shadow}
      />
    );
  }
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

/** A goal: days left to a date, with progress when it has a start date. */
function GoalPiece({ variant, stats, p, u, shadow, data, index }: PieceProps & { index: number }) {
  const goal = data.goals[index];
  if (!goal) return <div style={{ display: "flex" }} />;
  const state = goalState(goal, stats.today);
  // A goal that finished more than a week ago draws nothing.
  if (state.phase === "hidden") return <div style={{ display: "flex" }} />;
  const text = goalText(goal, state);
  const left = goalLeft(state);
  const color = goal.color || ringColor(data.rings, "goal", left, p.accent);
  const done = left === null ? 0 : 1 - left;

  if (variant === "ring") {
    const arc = left === null ? { from: 0, to: 1 } : ringArc(data.rings, left);
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Ring {...arc} color={color} mid={text.big} caption={text.small.toUpperCase()} p={p} u={u} shadow={shadow} />
        <div style={{ display: "flex", fontSize: 14 * u, fontWeight: 600, color: p.text, marginTop: 10 * u, lineHeight: 1.2, ...sh(shadow) }}>{text.name}</div>
      </div>
    );
  }

  if (variant === "line") {
    return (
      <div style={{ display: "flex", flexDirection: "column", width: 250 * u }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 15 * u, lineHeight: 1.2, ...sh(shadow) }}>
          <div style={{ display: "flex", fontWeight: 600, color: p.text, marginRight: 10 * u }}>{text.name}</div>
          <div style={{ display: "flex", color: p.sub }}>{text.line}</div>
        </div>
        {left === null ? null : (
          <div style={{ display: "flex", width: "100%", height: 4 * u, marginTop: 9 * u, borderRadius: 2 * u, backgroundColor: p.dim }}>
            <div style={{ display: "flex", width: `${done * 100}%`, height: "100%", borderRadius: 2 * u, backgroundColor: color }} />
          </div>
        )}
      </div>
    );
  }

  const wide = text.big.length > 4;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 250 * u, padding: `${18 * u}px ${20 * u}px`, borderRadius: 22 * u, backgroundColor: p.card }}>
      <div style={{ display: "flex", fontSize: 10.5 * u, fontWeight: 600, letterSpacing: 2 * u, color: p.sub, lineHeight: 1 }}>{text.name.toUpperCase()}</div>
      <div style={{ display: "flex", alignItems: "flex-end", marginTop: 8 * u }}>
        <div style={{ display: "flex", fontSize: (wide ? 40 : 56) * u, fontWeight: 600, letterSpacing: -1.2 * u, color: p.text, lineHeight: 1 }}>{text.big}</div>
        <div style={{ display: "flex", fontSize: 14 * u, color: p.sub, marginLeft: 8 * u, marginBottom: (wide ? 4 : 7) * u, lineHeight: 1 }}>{text.small}</div>
      </div>
      {left === null ? null : (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 16 * u }}>
          <div style={{ display: "flex", width: "100%", height: 8 * u, borderRadius: 4 * u, backgroundColor: p.dim }}>
            <div style={{ display: "flex", width: `${done * 100}%`, height: "100%", borderRadius: 4 * u, backgroundColor: color }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 9 * u, fontSize: 10.5 * u, lineHeight: 1 }}>
            <div style={{ display: "flex", color: p.sub }}>{shortDate(goal.start)}</div>
            <div style={{ display: "flex", fontWeight: 600, color: p.text }}>{text.progress}</div>
            <div style={{ display: "flex", color: p.sub }}>{shortDate(goal.date)}</div>
          </div>
        </div>
      )}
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

/** The quote's words, styled. Starred words take the accent colour when emphasis is on. */
function QuoteText({ text, st, size, p, u, align, shadow }: { text: string; st: QuoteStyle; size: number; p: Palette; u: number; align: PieceAlign; shadow?: string }) {
  const shown = st.upper ? text.toUpperCase() : text;
  const base: CSSProperties = { fontSize: size * u, fontWeight: st.weight === "bold" ? 600 : 400, lineHeight: st.line, letterSpacing: st.spacing * u, color: p.text, ...sh(shadow) };
  // One block per line the user typed; a long line still wraps inside its block.
  const lines = quoteLines(shown).map((line, n) => {
    const words = emphasisWords(line);
    if (!st.emphasis || !words.some((word) => word.some((run) => run.strong))) {
      return <div key={n} style={{ display: "flex", textAlign: textAlign(align), ...base }}>{plainQuote(line)}</div>;
    }
    // Mixed colours: satori has no inline spans, so every word is its own box in a wrapping row.
    return (
      <div key={n} style={{ display: "flex", flexWrap: "wrap", justifyContent: cross(align), columnGap: size * u * 0.27 + st.spacing * u, ...base }}>
        {words.map((word, i) => (
          <div key={i} style={{ display: "flex" }}>
            {word.map((run, j) => (
              <div key={j} style={{ display: "flex", ...(run.strong ? { color: p.accent } : {}) }}>{run.text}</div>
            ))}
          </div>
        ))}
      </div>
    );
  });
  if (lines.length === 1) return lines[0];
  return <div style={{ display: "flex", flexDirection: "column", alignItems: cross(align) }}>{lines}</div>;
}

function QuotePiece({ variant, p, u, align, shadow, data }: PieceProps) {
  const q = data.quote;
  const st = data.quoteStyle;
  const card = variant === "card";
  const minimal = variant === "minimal";
  const showAuthor = Boolean(q.author) && (st.author === "on" || (st.author === "auto" && !minimal));
  const showMark = st.mark === "on" || (st.mark === "auto" && minimal);
  // Text on a card needs no shadow.
  const shade = card ? undefined : shadow;
  const body = (
    <Stack align={align} style={card ? { flex: 1 } : { width: st.width * u }}>
      {showMark ? <div style={{ display: "flex", fontSize: 48 * u, color: p.accent, lineHeight: 0.8, height: 30 * u, ...sh(shade) }}>“</div> : null}
      <QuoteText text={q.text} st={st} size={card ? 15 : minimal ? 19 : 17} p={p} u={u} align={align} shadow={shade} />
      {showAuthor ? (
        card || minimal ? (
          <div style={{ display: "flex", fontSize: 11 * u, color: p.sub, marginTop: 6 * u, ...sh(shade) }}>{`— ${q.author}`}</div>
        ) : (
          <div style={{ display: "flex", fontSize: 10 * u, letterSpacing: 2.2 * u, color: p.sub, marginTop: 10 * u, ...sh(shade) }}>{q.author.toUpperCase()}</div>
        )
      ) : null}
    </Stack>
  );
  if (!card) return body;
  return (
    <div style={{ display: "flex", width: st.width * u, padding: `${18 * u}px ${18 * u}px`, borderRadius: 20 * u, backgroundColor: p.card }}>
      <div style={{ display: "flex", width: 3 * u, borderRadius: 2 * u, backgroundColor: p.accent, marginRight: 12 * u }} />
      {body}
    </div>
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
    case "goal2":
    case "goal3":
      return <GoalPiece {...props} index={goalIndex(id)} />;
    case "text":
      return <TextPiece {...props} />;
    case "quote":
      return <QuotePiece {...props} />;
  }
}
