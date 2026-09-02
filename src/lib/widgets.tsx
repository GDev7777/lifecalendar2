import { quoteOfTheDay } from "./quotes";
import { theme } from "./theme";
import type { LifeStats } from "./time";
import type { WidgetId } from "./config";

function cellColor(index: number, current: number) {
  if (index < current) return { fill: theme.accent, stroke: "transparent", strokeWidth: "0" };
  if (index === current) return { fill: theme.orange, stroke: "transparent", strokeWidth: "0" };
  return { fill: "transparent", stroke: theme.dim, strokeWidth: "2" };
}

function DaysLife({ stats, variant }: { stats: LifeStats; variant: string }) {
  const pct = Math.max(0, Math.min(100, (stats.daysLeft / stats.totalDaysInLife) * 100));
  const n = stats.daysLeft.toLocaleString("en-US");

  if (variant === "big") {
    return (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 92, color: theme.orange, fontWeight: 700, letterSpacing: "-3px" }}>
          {n}
        </div>
        <div style={{ display: "flex", fontSize: 28, color: theme.accent, fontWeight: 500, marginTop: 4 }}>
          days left in life
        </div>
      </div>
    );
  }

  if (variant === "stacked") {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 22, color: theme.accent, letterSpacing: "6px", fontWeight: 600 }}>
          YOU HAVE
        </div>
        <div style={{ display: "flex", fontSize: 80, color: theme.orange, fontWeight: 700, letterSpacing: "-2px" }}>
          {n}
        </div>
        <div style={{ display: "flex", fontSize: 22, color: theme.accent, letterSpacing: "4px", fontWeight: 600 }}>
          DAYS LEFT
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        fontSize: 40,
        color: theme.accent,
        fontWeight: 600,
        letterSpacing: "-1px",
        alignItems: "center",
      }}
    >
      You have&nbsp;<span style={{ color: theme.orange }}>{n}</span>
      &nbsp;days left
      <div style={{ display: "flex", alignItems: "center", marginLeft: 24 }}>
        <div
          style={{
            display: "flex",
            width: 64,
            height: 28,
            border: `2px solid ${theme.accent}`,
            borderRadius: 5,
            padding: 3,
          }}
        >
          <div
            style={{
              display: "flex",
              width: `${pct}%`,
              height: "100%",
              backgroundColor: theme.orange,
              borderRadius: 2,
            }}
          />
        </div>
        <div
          style={{
            display: "flex",
            width: 5,
            height: 14,
            backgroundColor: theme.accent,
            borderTopRightRadius: 4,
            borderBottomRightRadius: 4,
          }}
        />
      </div>
    </div>
  );
}

function LifeGrid({ stats, variant }: { stats: LifeStats; variant: string }) {
  const { age } = stats;
  const years = Math.max(1, Math.round(stats.life));

  if (variant === "dots") {
    const total = years;
    const cols = 10;
    const size = 28;
    const gap = 14;
    const rows = Math.ceil(total / cols);
    const width = cols * size + (cols - 1) * gap;
    const height = rows * size + (rows - 1) * gap;
    const dots = Array.from({ length: total }).map((_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const c = cellColor(i, age);
      return (
        <circle
          key={i}
          cx={col * (size + gap) + size / 2}
          cy={row * (size + gap) + size / 2}
          r={size / 2}
          fill={c.fill}
          stroke={c.stroke}
          strokeWidth={c.strokeWidth}
        />
      );
    });
    return (
      <div style={{ display: "flex" }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {dots}
        </svg>
      </div>
    );
  }

  if (variant === "bars") {
    const total = Math.ceil(years / 2);
    const cols = 10;
    const bw = 40;
    const bh = 18;
    const gap = 12;
    const rows = Math.ceil(total / cols);
    const width = cols * bw + (cols - 1) * gap;
    const height = rows * bh + (rows - 1) * gap;
    const bars = Array.from({ length: total }).map((_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const left = cellColor(i * 2, age);
      const right = cellColor(i * 2 + 1, age);
      return (
        <g key={i} transform={`translate(${col * (bw + gap)}, ${row * (bh + gap)})`}>
          <rect x="0" y="0" width={bw / 2 - 1} height={bh} rx="4" fill={left.fill === "transparent" ? theme.dim : left.fill} />
          <rect x={bw / 2 + 1} y="0" width={bw / 2 - 1} height={bh} rx="4" fill={right.fill === "transparent" ? theme.dim : right.fill} />
        </g>
      );
    });
    return (
      <div style={{ display: "flex" }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {bars}
        </svg>
      </div>
    );
  }

  const totalCells = Math.ceil(years / 2);
  const cols = 10;
  const size = 48;
  const gap = 16;
  const rows = Math.ceil(totalCells / cols);
  const width = cols * size + (cols - 1) * gap;
  const height = rows * size + (rows - 1) * gap;
  const cells = Array.from({ length: totalCells }).map((_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const leftStyle = cellColor(i * 2, age);
    const rightStyle = cellColor(i * 2 + 1, age);
    return (
      <g key={`cell-${i}`} transform={`translate(${col * (size + gap)}, ${row * (size + gap)})`}>
        <path d="M 24 0 A 24 24 0 0 0 24 48 Z" fill={leftStyle.fill} stroke={leftStyle.stroke} strokeWidth={leftStyle.strokeWidth} />
        <path d="M 24 0 A 24 24 0 0 1 24 48 Z" fill={rightStyle.fill} stroke={rightStyle.stroke} strokeWidth={rightStyle.strokeWidth} />
      </g>
    );
  });
  return (
    <div style={{ display: "flex" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {cells}
      </svg>
    </div>
  );
}

function DaysYear({ stats, variant }: { stats: LifeStats; variant: string }) {
  const n = stats.daysLeftThisYear.toLocaleString("en-US");
  if (variant === "big") {
    return (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 80, color: theme.orange, fontWeight: 700, letterSpacing: "-2px" }}>{n}</div>
        <div style={{ display: "flex", fontSize: 24, color: theme.accent, fontWeight: 500 }}>days left this year</div>
      </div>
    );
  }
  if (variant === "frac") {
    return (
      <div style={{ display: "flex", alignItems: "baseline" }}>
        <div style={{ display: "flex", fontSize: 64, color: theme.orange, fontWeight: 700 }}>{n}</div>
        <div style={{ display: "flex", fontSize: 32, color: theme.dim, marginLeft: 10, fontWeight: 500 }}>
          / {stats.daysInCurrentYear}
        </div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", fontSize: 28, color: theme.accent, fontWeight: 500, letterSpacing: "-0.5px" }}>
      You have&nbsp;<span style={{ color: theme.orange }}>{n}</span>
      &nbsp;days left in this year
    </div>
  );
}

function YearGrid({ stats, variant }: { stats: LifeStats; variant: string }) {
  if (variant === "months") {
    const monthLens = [31, stats.daysInCurrentYear === 366 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let cursor = 0;
    const bars = monthLens.map((len, i) => {
      const start = cursor;
      cursor += len;
      const done = Math.max(0, Math.min(len, stats.currentOngoingDayIndex - start));
      const pct = (done / len) * 100;
      const currentMonth = stats.currentOngoingDayIndex >= start && stats.currentOngoingDayIndex < start + len;
      return (
        <div key={i} style={{ display: "flex", width: 72, height: 14, backgroundColor: theme.dim, borderRadius: 7, overflow: "hidden" }}>
          <div
            style={{
              display: "flex",
              width: `${pct}%`,
              height: "100%",
              backgroundColor: currentMonth ? theme.orange : theme.accent,
            }}
          />
        </div>
      );
    });
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", gap: 12 }}>{bars.slice(0, 4)}</div>
        <div style={{ display: "flex", gap: 12 }}>{bars.slice(4, 8)}</div>
        <div style={{ display: "flex", gap: 12 }}>{bars.slice(8, 12)}</div>
      </div>
    );
  }

  const cols = variant === "compact" ? 21 : 15;
  const size = variant === "compact" ? 12 : 20;
  const gap = variant === "compact" ? 6 : 12;
  const rows = Math.ceil(stats.daysInCurrentYear / cols);
  const width = cols * size + (cols - 1) * gap;
  const height = rows * size + (rows - 1) * gap;
  const dots = Array.from({ length: stats.daysInCurrentYear }).map((_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const c = cellColor(i, stats.currentOngoingDayIndex);
    return (
      <circle
        key={`day-${i}`}
        cx={col * (size + gap) + size / 2}
        cy={row * (size + gap) + size / 2}
        r={size / 2}
        fill={c.fill}
        stroke={c.stroke}
        strokeWidth={c.strokeWidth}
      />
    );
  });
  return (
    <div style={{ display: "flex" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {dots}
      </svg>
    </div>
  );
}

function DaysWeek({ stats, variant }: { stats: LifeStats; variant: string }) {
  const n = stats.daysLeftThisWeek.toLocaleString("en-US");
  if (variant === "big") {
    return (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 80, color: theme.orange, fontWeight: 700 }}>{n}</div>
        <div style={{ display: "flex", fontSize: 24, color: theme.accent, fontWeight: 500 }}>days left this week</div>
      </div>
    );
  }
  if (variant === "pills") {
    const labels = ["M", "T", "W", "T", "F", "S", "S"];
    return (
      <div style={{ display: "flex", gap: 10 }}>
        {labels.map((label, i) => {
          const past = i < stats.weekDayIndex;
          const today = i === stats.weekDayIndex;
          return (
            <div
              key={i}
              style={{
                display: "flex",
                width: 52,
                height: 52,
                borderRadius: 26,
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 700,
                color: past || today ? "#111" : theme.accent,
                backgroundColor: today ? theme.orange : past ? theme.accent : "transparent",
                border: past || today ? "none" : `2px solid ${theme.dim}`,
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", fontSize: 28, color: theme.accent, fontWeight: 500, letterSpacing: "-0.5px" }}>
      You have&nbsp;<span style={{ color: theme.orange }}>{n}</span>
      &nbsp;days left in this week
    </div>
  );
}

function QuoteWidget({ stats, variant }: { stats: LifeStats; variant: string }) {
  const q = quoteOfTheDay(stats.currentOngoingDayIndex);
  if (variant === "card") {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 860,
          padding: "28px 32px",
          backgroundColor: "rgba(0,0,0,0.28)",
          borderRadius: 28,
        }}
      >
        <div style={{ display: "flex", fontSize: 32, color: theme.accent, fontWeight: 600, lineHeight: 1.35 }}>
          {q.text}
        </div>
        <div style={{ display: "flex", fontSize: 22, color: theme.green, marginTop: 14, fontWeight: 500 }}>
          — {q.author}
        </div>
      </div>
    );
  }
  if (variant === "italic") {
    return (
      <div style={{ display: "flex", flexDirection: "column", width: 860, alignItems: "flex-end" }}>
        <div style={{ display: "flex", fontSize: 30, color: theme.accent, fontStyle: "italic", fontWeight: 500, lineHeight: 1.4 }}>
          {q.text}
        </div>
        <div style={{ display: "flex", fontSize: 20, color: theme.green, marginTop: 10 }}>{q.author}</div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 900, alignItems: "center" }}>
      <div style={{ display: "flex", fontSize: 34, color: theme.accent, fontWeight: 600, textAlign: "center", lineHeight: 1.3 }}>
        {q.text}
      </div>
      <div style={{ display: "flex", fontSize: 22, color: theme.green, marginTop: 12, fontWeight: 500 }}>
        — {q.author}
      </div>
    </div>
  );
}

export function WidgetBody({ id, variant, stats }: { id: WidgetId; variant: string; stats: LifeStats }) {
  switch (id) {
    case "daysLife":
      return <DaysLife stats={stats} variant={variant} />;
    case "gridLife":
      return <LifeGrid stats={stats} variant={variant} />;
    case "daysYear":
      return <DaysYear stats={stats} variant={variant} />;
    case "gridYear":
      return <YearGrid stats={stats} variant={variant} />;
    case "daysWeek":
      return <DaysWeek stats={stats} variant={variant} />;
    case "quote":
      return <QuoteWidget stats={stats} variant={variant} />;
  }
}
