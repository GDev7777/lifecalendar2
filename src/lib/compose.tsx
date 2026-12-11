import { DEMO_BACKGROUNDS, ISLAND_VARIANT, type WallpaperConfig } from "./config";
import { IslandLayer } from "./island";
import { NOISE_URI } from "./noise";
import { theme } from "./theme";
import type { LifeStats } from "./time";
import { WidgetBody } from "./widgets";

function isImageBg(bg: string): boolean {
  return /^(https?:|data:)/i.test(bg);
}

function BackgroundLayer({ config }: { config: WallpaperConfig }) {
  const demo = DEMO_BACKGROUNDS.find((d) => d.src === config.bg);
  const frame = {
    position: "absolute" as const,
    width: `${config.bgScale * 100}%`,
    height: `${config.bgScale * 100}%`,
    left: `${config.bgX - config.bgScale * 50}%`,
    top: `${config.bgY - config.bgScale * 50}%`,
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

  if (isImageBg(config.bg)) {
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
      {isImageBg(config.bg) ? (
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
          <BackgroundLayer config={config} />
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

export function ComposedWallpaper({
  config,
  stats,
}: {
  config: WallpaperConfig;
  stats: LifeStats;
}) {
  // Island pieces are drawn inside the island bar, not at their own x/y.
  const layers = config.widgets.filter((w) => w.variant !== ISLAND_VARIANT).sort((a, b) => a.z - b.z);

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
      {config.glass.on ? <GlassFilter config={config} /> : null}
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
      <IslandLayer
        config={config}
        stats={stats}
        mode="png"
        background={isImageBg(config.bg) ? <BackgroundLayer config={config} /> : undefined}
      />
    </div>
  );
}
