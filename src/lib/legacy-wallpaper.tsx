import type { LifeStats } from "./time";
import { theme } from "./theme";

export function LegacyWallpaper({
  stats,
}: {
  stats: LifeStats;
}) {
  const { age, life, daysLeft, totalDaysInLife, daysInCurrentYear, currentOngoingDayIndex, daysLeftThisYear } = stats;

  const totalCells = Math.ceil(Math.max(1, Math.round(life)) / 2);
  const cols1 = 10;
  const size1 = 48;
  const gap1 = 16;
  const lifetimeRows = Math.ceil(totalCells / cols1);
  const grid1Width = cols1 * size1 + (cols1 - 1) * gap1;
  const grid1Height = lifetimeRows * size1 + (lifetimeRows - 1) * gap1;

  const lifetimeSvgElements = Array.from({ length: totalCells }).map((_, i) => {
    const col = i % cols1;
    const row = Math.floor(i / cols1);
    const x = col * (size1 + gap1);
    const y = row * (size1 + gap1);
    const getColors = (halfIndex: number) => {
      if (halfIndex < age) return { fill: theme.accent, stroke: "transparent", strokeWidth: "0" };
      if (halfIndex === age) return { fill: theme.orange, stroke: "transparent", strokeWidth: "0" };
      return { fill: "transparent", stroke: theme.dim, strokeWidth: "2" };
    };
    const leftStyle = getColors(i * 2);
    const rightStyle = getColors(i * 2 + 1);
    return (
      <g key={`cell-${i}`} transform={`translate(${x}, ${y})`}>
        <path
          d="M 24 0 A 24 24 0 0 0 24 48 Z"
          fill={leftStyle.fill}
          stroke={leftStyle.stroke}
          strokeWidth={leftStyle.strokeWidth}
        />
        <path
          d="M 24 0 A 24 24 0 0 1 24 48 Z"
          fill={rightStyle.fill}
          stroke={rightStyle.stroke}
          strokeWidth={rightStyle.strokeWidth}
        />
      </g>
    );
  });

  const cols2 = 15;
  const size2 = 20;
  const gap2 = 12;
  const yearRows = Math.ceil(daysInCurrentYear / cols2);
  const grid2Width = cols2 * size2 + (cols2 - 1) * gap2;
  const grid2Height = yearRows * size2 + (yearRows - 1) * gap2;

  const daysSvgElements = Array.from({ length: daysInCurrentYear }).map((_, i) => {
    const col = i % cols2;
    const row = Math.floor(i / cols2);
    const x = col * (size2 + gap2);
    const y = row * (size2 + gap2);
    let fill = "transparent";
    let stroke: string = theme.dim;
    let strokeWidth = "2";
    if (i < currentOngoingDayIndex) {
      fill = theme.accent;
      stroke = "transparent";
      strokeWidth = "0";
    } else if (i === currentOngoingDayIndex) {
      fill = theme.orange;
      stroke = "transparent";
      strokeWidth = "0";
    }
    return (
      <circle
        key={`day-${i}`}
        cx={x + size2 / 2}
        cy={y + size2 / 2}
        r={size2 / 2}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  });

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        backgroundColor: theme.bg,
        fontFamily: "sans-serif",
        position: "relative",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 1000,
          left: 60,
          width: 1050,
          height: 1150,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
        }}
      >
        <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              fontSize: 40,
              color: theme.accent,
              marginBottom: "40px",
              fontWeight: 600,
              letterSpacing: "-1px",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            You have &nbsp;<span style={{ color: theme.orange }}>{daysLeft.toLocaleString("en-US")}</span>&nbsp; days left
            <div style={{ display: "flex", alignItems: "center", marginLeft: "24px" }}>
              <div
                style={{
                  display: "flex",
                  width: "64px",
                  height: "28px",
                  border: `2px solid ${theme.accent}`,
                  borderRadius: "5px",
                  padding: "3px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: `${Math.max(0, Math.min(100, (daysLeft / totalDaysInLife) * 100))}%`,
                    height: "100%",
                    backgroundColor: theme.orange,
                    borderRadius: "2px",
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  width: "5px",
                  height: "14px",
                  backgroundColor: theme.accent,
                  borderTopRightRadius: "4px",
                  borderBottomRightRadius: "4px",
                }}
              />
            </div>
          </div>
          <div style={{ display: "flex" }}>
            <svg width={grid1Width} height={grid1Height} viewBox={`0 0 ${grid1Width} ${grid1Height}`}>
              {lifetimeSvgElements}
            </svg>
          </div>
        </div>

        <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              color: "#ffffff",
              gap: "8px",
              textAlign: "center",
              marginTop: "40px",
              marginBottom: "40px",
            }}
          >
            <div style={{ display: "flex", fontSize: 40, fontWeight: 600 }}>
              <span style={{ color: theme.green }}>Re</span>st &nbsp;|&nbsp;{" "}
              <span style={{ color: theme.green }}>Re</span>set &nbsp;|&nbsp;{" "}
              <span style={{ color: theme.green }}>Re</span>start &nbsp;|&nbsp;{" "}
              <span style={{ color: theme.green }}>Re</span>focus
            </div>
            <div style={{ display: "flex", fontSize: 24, fontWeight: 400 }}>
              as &nbsp;<span style={{ color: theme.green }}>many times</span>&nbsp; as you need to.
            </div>
          </div>
        </div>

        <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: theme.accent,
              marginBottom: "32px",
              fontWeight: 500,
              letterSpacing: "-0.5px",
              justifyContent: "center",
            }}
          >
            You have &nbsp;
            <span style={{ color: theme.orange }}>{daysLeftThisYear.toLocaleString("en-US")}</span>
            &nbsp; days left in this year
          </div>
          <div style={{ display: "flex" }}>
            <svg width={grid2Width} height={grid2Height} viewBox={`0 0 ${grid2Width} ${grid2Height}`}>
              {daysSvgElements}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
