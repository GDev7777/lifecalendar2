import { DEMO_BACKGROUNDS, type WallpaperConfig } from "./config";
import { theme } from "./theme";
import type { LifeStats } from "./time";
import { WidgetBody } from "./widgets";

function BackgroundLayer({ config }: { config: WallpaperConfig }) {
  const demo = DEMO_BACKGROUNDS.find((d) => d.src === config.bg);
  const frame = {
    position: "absolute" as const,
    width: `${config.bgScale * 100}%`,
    height: `${config.bgScale * 100}%`,
    left: `${config.bgX}%`,
    top: `${config.bgY}%`,
    transform: "translate(-50%, -50%)",
    display: "flex" as const,
  };

  if (demo) {
    return (
      <div
        style={{
          ...frame,
          backgroundImage: `linear-gradient(180deg, ${demo.from}, ${demo.to})`,
        }}
      />
    );
  }

  if (config.bg) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={config.bg}
        alt=""
        width={config.width}
        height={config.height}
        style={{
          ...frame,
          objectFit: "cover",
        }}
      />
    );
  }

  return <div style={{ ...frame, backgroundColor: theme.bg }} />;
}

function GlassFilter({ config }: { config: WallpaperConfig }) {
  const { glass } = config;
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
        backgroundColor: `rgba(255,255,255,${glass.opacity * 0.22})`,
        border: "2px solid rgba(255,255,255,0.28)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          opacity: glass.noise,
          backgroundImage: "radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)",
          backgroundSize: "8px 8px",
        }}
      />
    </div>
  );
}

export function ComposedWallpaper({
  config,
  stats,
}: {
  config: WallpaperConfig;
  stats: LifeStats;
}) {
  const layers = [...config.widgets].sort((a, b) => a.z - b.z);

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        backgroundColor: theme.bg,
        fontFamily: "sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <BackgroundLayer config={config} />
      <GlassFilter config={config} />
      {layers.map((widget) => (
        <div
          key={widget.id}
          style={{
            display: "flex",
            position: "absolute",
            left: `${widget.x}%`,
            top: `${widget.y}%`,
          }}
        >
          <WidgetBody id={widget.id} variant={widget.variant} stats={stats} />
        </div>
      ))}
    </div>
  );
}
