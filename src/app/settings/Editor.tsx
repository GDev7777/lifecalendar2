"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clamp,
  DEFAULT_CONFIG,
  DEMO_BACKGROUNDS,
  GRID_STEP,
  normalizeConfig,
  SCREEN_PRESETS,
  SNAP_STORAGE_KEY,
  STORAGE_KEY,
  WIDGET_CATALOG,
  WIDGET_CATEGORIES,
  defaultVariant,
  snapFromCenter,
  wallpaperUrl,
  type EditorLayer,
  type GlassLayer,
  type PlacedWidget,
  type WallpaperConfig,
  type WidgetId,
} from "@/lib/config";
import { compressImage } from "@/lib/compress-image";
import { computeLifeStats, type LifeStats } from "@/lib/time";
import { WidgetBody } from "@/lib/widgets";

type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";
type ResizeCorner = "nw" | "ne" | "sw" | "se";
type DragState =
  | {
      kind: "widgets";
      ids: WidgetId[];
      origin: Record<string, { x: number; y: number }>;
      pointerX: number;
      pointerY: number;
    }
  | { kind: "glass"; grabX: number; grabY: number }
  | { kind: "glass-resize"; corner: ResizeCorner; start: GlassLayer; pointerX: number; pointerY: number }
  | { kind: "bg"; startX: number; startY: number; bgX: number; bgY: number };

const DUMMY_STATS: LifeStats = {
  age: 25,
  daysLived: 9000,
  daysLeft: 20000,
  totalDaysInLife: 80 * 365.25,
  daysInCurrentYear: 365,
  currentOngoingDayIndex: 100,
  daysLeftThisYear: 264,
  daysLeftThisWeek: 3,
  weekDayIndex: 3,
};

function isBirthday(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime());
}

function widgetLabel(id: WidgetId): string {
  return WIDGET_CATALOG.find((item) => item.id === id)?.label ?? id;
}

function pct(event: React.PointerEvent, phone: HTMLDivElement) {
  const rect = phone.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 100,
    y: ((event.clientY - rect.top) / rect.height) * 100,
  };
}

export default function Editor() {
  const [config, setConfig] = useState<WallpaperConfig>(DEFAULT_CONFIG);
  const [ready, setReady] = useState(false);
  const [selectedIds, setSelectedIds] = useState<WidgetId[]>([]);
  const [layer, setLayer] = useState<EditorLayer>("text");
  const [localBg, setLocalBg] = useState("");
  const [bgNote, setBgNote] = useState("");
  const [bgBusy, setBgBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const [snap, setSnap] = useState(false);
  const phoneRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setConfig(normalizeConfig(JSON.parse(raw) as Partial<WallpaperConfig>));
    } catch {
      /* keep defaults */
    }
    setSnap(localStorage.getItem(SNAP_STORAGE_KEY) === "1");
    setOrigin(window.location.origin);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }, [config, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(SNAP_STORAGE_KEY, snap ? "1" : "0");
  }, [ready, snap]);

  const stats = useMemo(
    () => (isBirthday(config.birthday) ? computeLifeStats(config.birthday, config.life) : DUMMY_STATS),
    [config.birthday, config.life],
  );

  const enabled = useMemo(() => new Set(config.widgets.map((w) => w.id)), [config.widgets]);
  const previewBg = config.bg.startsWith("/demo/") ? config.bg : config.bg || localBg;

  const update = useCallback((patch: Partial<WallpaperConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const maybeSnap = (n: number, max: number) => (snap ? snapFromCenter(n, max) : clamp(n, 0, max));

  const toggleWidget = (id: WidgetId, on: boolean) => {
    setConfig((prev) => {
      if (on) {
        if (prev.widgets.some((w) => w.id === id)) return prev;
        const z = Math.max(0, ...prev.widgets.map((w) => w.z)) + 1;
        return {
          ...prev,
          widgets: [
            ...prev.widgets,
            {
              id,
              variant: defaultVariant(id),
              x: maybeSnap(20, 90),
              y: maybeSnap(40, 90),
              z,
            },
          ],
        };
      }
      setSelectedIds((ids) => ids.filter((item) => item !== id));
      return { ...prev, widgets: prev.widgets.filter((w) => w.id !== id) };
    });
  };

  const setVariant = (id: WidgetId, variant: string) => {
    setConfig((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, variant } : w)),
    }));
  };

  const alignSelection = (mode: AlignMode) => {
    const phone = phoneRef.current;
    if (!phone) return;
    const ids = selectedIds.length ? selectedIds : config.widgets.map((w) => w.id);
    const phoneRect = phone.getBoundingClientRect();
    setConfig((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => {
        if (!ids.includes(w.id)) return w;
        const el = phone.querySelector(`[data-widget="${w.id}"]`);
        if (!(el instanceof HTMLElement)) return w;
        const r = el.getBoundingClientRect();
        const wPct = (r.width / phoneRect.width) * 100;
        const hPct = (r.height / phoneRect.height) * 100;
        let x = w.x;
        let y = w.y;
        if (mode === "left") x = 4;
        if (mode === "center") x = 50 - wPct / 2;
        if (mode === "right") x = 96 - wPct;
        if (mode === "top") y = 4;
        if (mode === "middle") y = 50 - hPct / 2;
        if (mode === "bottom") y = 92 - hPct;
        return { ...w, x: maybeSnap(x, 90), y: maybeSnap(y, 90) };
      }),
    }));
  };

  const onWidgetPointerDown = (event: React.PointerEvent<HTMLDivElement>, widget: PlacedWidget) => {
    if (layer !== "text") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.shiftKey || event.metaKey || event.ctrlKey) {
      setSelectedIds((ids) => (ids.includes(widget.id) ? ids.filter((id) => id !== widget.id) : [...ids, widget.id]));
      return;
    }
    const ids = selectedIds.includes(widget.id) ? selectedIds : [widget.id];
    setSelectedIds(ids);
    const point = pct(event, phone);
    const origin: Record<string, { x: number; y: number }> = {};
    for (const item of config.widgets) {
      if (ids.includes(item.id)) origin[item.id] = { x: item.x, y: item.y };
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "widgets", ids, origin, pointerX: point.x, pointerY: point.y };
  };

  const onGlassPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (layer !== "filter") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    const point = pct(event, phone);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      kind: "glass",
      grabX: point.x - config.glass.x,
      grabY: point.y - config.glass.y,
    };
  };

  const onGlassResizeDown = (event: React.PointerEvent<HTMLDivElement>, corner: ResizeCorner) => {
    if (layer !== "filter") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    const point = pct(event, phone);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "glass-resize", corner, start: { ...config.glass }, pointerX: point.x, pointerY: point.y };
  };

  const onBgPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (layer !== "bg") {
      if (layer === "text") setSelectedIds([]);
      return;
    }
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    const point = pct(event, phone);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "bg", startX: point.x, startY: point.y, bgX: config.bgX, bgY: config.bgY };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const phone = phoneRef.current;
    if (!drag || !phone) return;
    const point = pct(event, phone);

    if (drag.kind === "widgets") {
      const dx = point.x - drag.pointerX;
      const dy = point.y - drag.pointerY;
      setConfig((prev) => ({
        ...prev,
        widgets: prev.widgets.map((w) => {
          const start = drag.origin[w.id];
          if (!start) return w;
          return { ...w, x: maybeSnap(start.x + dx, 90), y: maybeSnap(start.y + dy, 90) };
        }),
      }));
      return;
    }

    if (drag.kind === "glass") {
      setConfig((prev) => ({
        ...prev,
        glass: {
          ...prev.glass,
          x: maybeSnap(point.x - drag.grabX, 90),
          y: maybeSnap(point.y - drag.grabY, 90),
        },
      }));
      return;
    }

    if (drag.kind === "glass-resize") {
      const dx = point.x - drag.pointerX;
      const dy = point.y - drag.pointerY;
      const s = drag.start;
      let { x, y, w, h } = s;
      if (drag.corner.includes("e")) w = clamp(s.w + dx, 8, 100 - s.x);
      if (drag.corner.includes("s")) h = clamp(s.h + dy, 8, 100 - s.y);
      if (drag.corner.includes("w")) {
        const nextX = clamp(s.x + dx, 0, s.x + s.w - 8);
        w = s.w + (s.x - nextX);
        x = nextX;
      }
      if (drag.corner.includes("n")) {
        const nextY = clamp(s.y + dy, 0, s.y + s.h - 8);
        h = s.h + (s.y - nextY);
        y = nextY;
      }
      setConfig((prev) => ({ ...prev, glass: { ...prev.glass, x, y, w, h } }));
      return;
    }

    const dx = (point.x - drag.startX) * 0.6;
    const dy = (point.y - drag.startY) * 0.6;
    setConfig((prev) => ({
      ...prev,
      bgX: clamp(drag.bgX + dx, 0, 100),
      bgY: clamp(drag.bgY + dy, 0, 100),
    }));
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      event.currentTarget.releasePointerCapture(event.pointerId);
      dragRef.current = null;
    }
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setBgBusy(true);
    setBgNote("");
    const objectUrl = URL.createObjectURL(file);
    setLocalBg((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });
    try {
      const compressed = await compressImage(file);
      const body = new FormData();
      body.append("file", compressed, "bg.jpg");
      const res = await fetch("/api/bg", { method: "POST", body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setBgNote(data.error || "Upload failed. Using a local preview. Pick a demo BG for the Shortcut URL.");
        update({ bg: objectUrl.startsWith("blob:") ? "" : objectUrl, bgScale: 1, bgX: 50, bgY: 50 });
        return;
      }
      update({ bg: data.url, bgScale: 1, bgX: 50, bgY: 50 });
      setLocalBg("");
      URL.revokeObjectURL(objectUrl);
      setBgNote("Background uploaded.");
    } catch {
      setBgNote("Could not upload. Pick a demo background for the daily URL.");
    } finally {
      setBgBusy(false);
    }
  };

  const toggleSnap = () => {
    setSnap((on) => {
      const next = !on;
      if (next) {
        setConfig((prev) => ({
          ...prev,
          widgets: prev.widgets.map((w) => ({
            ...w,
            x: snapFromCenter(w.x, 90),
            y: snapFromCenter(w.y, 90),
          })),
          glass: {
            ...prev.glass,
            x: snapFromCenter(prev.glass.x, 90),
            y: snapFromCenter(prev.glass.y, 90),
          },
        }));
      }
      return next;
    });
  };

  const copyWallpaperUrl = async () => {
    const url = wallpaperUrl(window.location.origin, config);
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const previewHeight = 680;
  const previewWidth = previewHeight * (config.width / config.height);
  const scale = previewWidth / config.width;
  const canCopy = isBirthday(config.birthday);
  const demo = DEMO_BACKGROUNDS.find((d) => d.src === previewBg);

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-4 py-8 lg:flex-row lg:items-start">
      <aside className="w-full shrink-0 space-y-6 lg:w-[22rem]">
        <header>
          <p className="text-xs font-medium tracking-[0.2em] text-orange-400 uppercase">Life Calendar</p>
          <h1 className="mt-1 text-2xl font-semibold">Wallpaper settings</h1>
        </header>

        <label className="block space-y-1.5 text-sm">
          <span className="text-neutral-300">Birthday</span>
          <input
            type="date"
            value={config.birthday}
            onChange={(e) => update({ birthday: e.target.value })}
            className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-neutral-100"
          />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="text-neutral-300">Life expectancy (years)</span>
          <input
            type="number"
            min={1}
            max={120}
            value={config.life}
            onChange={(e) => update({ life: Number(e.target.value) || 80 })}
            className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-neutral-100"
          />
        </label>

        <label className="block space-y-1.5 text-sm">
          <span className="text-neutral-300">Screen</span>
          <select
            value={`${config.width}x${config.height}`}
            onChange={(e) => {
              const preset = SCREEN_PRESETS.find((p) => `${p.width}x${p.height}` === e.target.value);
              if (preset) update({ width: preset.width, height: preset.height });
            }}
            className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-neutral-100"
          >
            {SCREEN_PRESETS.map((preset) => (
              <option key={preset.name} value={`${preset.width}x${preset.height}`}>
                {preset.name} ({preset.width}×{preset.height})
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <p className="text-sm text-neutral-300">Layers</p>
          <p className="text-xs text-neutral-500">Front to back: Text, Filter, BG</p>
          <div className="grid grid-cols-3 gap-1">
            {([
              ["text", "Text"],
              ["filter", "Filter"],
              ["bg", "BG"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLayer(id)}
                className={`rounded-lg px-2 py-2 text-sm font-medium ${
                  layer === id ? "bg-orange-500 text-black" : "border border-neutral-700 bg-neutral-900 text-neutral-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {layer === "bg" ? (
          <div className="space-y-3">
            <p className="text-sm text-neutral-300">Background</p>
            <p className="text-xs text-neutral-500">Demo folder: public/demo. Drag on the phone to pan.</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_BACKGROUNDS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLocalBg("");
                    update({ bg: item.src, bgScale: 1, bgX: 50, bgY: 50 });
                  }}
                  className={`overflow-hidden rounded-lg border text-left ${
                    config.bg === item.src ? "border-orange-400" : "border-neutral-800"
                  }`}
                >
                  <div className="h-16 w-full" style={{ backgroundImage: `linear-gradient(180deg, ${item.from}, ${item.to})` }} />
                  <span className="block px-2 py-1 text-xs text-neutral-300">{item.label}</span>
                </button>
              ))}
            </div>
            <label className="flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-neutral-700 px-3 py-3 text-sm text-neutral-300 hover:border-orange-400">
              {bgBusy ? "Uploading…" : "Upload image"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
            </label>
            <label className="block space-y-1 text-sm text-neutral-300">
              Size {Math.round(config.bgScale * 100)}%
              <input
                type="range"
                min={1}
                max={2.4}
                step={0.05}
                value={config.bgScale}
                onChange={(e) => update({ bgScale: Number(e.target.value) })}
                className="w-full accent-orange-400"
              />
            </label>
            {bgNote ? <p className="text-xs text-amber-400">{bgNote}</p> : null}
          </div>
        ) : null}

        {layer === "filter" ? (
          <div className="space-y-3">
            <p className="text-sm text-neutral-300">Glass morph</p>
            <p className="text-xs text-neutral-500">Drag the rectangle. Corners resize. Place it under the calendars.</p>
            <label className="block space-y-1 text-sm text-neutral-300">
              Corner curve {Math.round(config.glass.radius)}
              <input
                type="range"
                min={0}
                max={100}
                value={config.glass.radius}
                onChange={(e) => update({ glass: { ...config.glass, radius: Number(e.target.value) } })}
                className="w-full accent-orange-400"
              />
            </label>
            <label className="block space-y-1 text-sm text-neutral-300">
              Opacity {Math.round(config.glass.opacity * 100)}%
              <input
                type="range"
                min={0.05}
                max={0.85}
                step={0.01}
                value={config.glass.opacity}
                onChange={(e) => update({ glass: { ...config.glass, opacity: Number(e.target.value) } })}
                className="w-full accent-orange-400"
              />
            </label>
            <label className="block space-y-1 text-sm text-neutral-300">
              Noise {Math.round(config.glass.noise * 100)}%
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={config.glass.noise}
                onChange={(e) => update({ glass: { ...config.glass, noise: Number(e.target.value) } })}
                className="w-full accent-orange-400"
              />
            </label>
          </div>
        ) : null}

        {layer === "text" ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm text-neutral-300">Align</p>
              <p className="text-xs text-neutral-500">Shift-click to select several pieces, then align.</p>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ["left", "Left"],
                    ["center", "Center"],
                    ["right", "Right"],
                    ["top", "Top"],
                    ["middle", "Middle"],
                    ["bottom", "Bottom"],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => alignSelection(mode)}
                    className="rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-neutral-200 hover:border-orange-400"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-neutral-300">Placement</p>
              <button
                type="button"
                onClick={toggleSnap}
                aria-pressed={snap}
                className={`w-full rounded-lg px-4 py-2.5 text-sm font-medium ${
                  snap ? "bg-orange-500 text-black" : "border border-neutral-700 bg-neutral-900 text-neutral-200"
                }`}
              >
                Snap to grid {snap ? "on" : "off"}
              </button>
              <p className="text-xs text-neutral-500">Grid origin is the center of the phone (W/2, H/2).</p>
            </div>

            {WIDGET_CATEGORIES.map((category) => (
              <fieldset key={category.id} className="space-y-2">
                <legend className="text-sm font-medium text-neutral-200">{category.label}</legend>
                {category.items.map((item) => {
                  const placed = config.widgets.find((w) => w.id === item.id);
                  return (
                    <div key={item.id} className="space-y-1 rounded-lg border border-neutral-800 p-2">
                      <label className="flex items-center gap-2 text-sm text-neutral-200">
                        <input
                          type="checkbox"
                          checked={enabled.has(item.id)}
                          onChange={(e) => toggleWidget(item.id, e.target.checked)}
                          className="accent-orange-400"
                        />
                        {item.label}
                      </label>
                      {placed ? (
                        <select
                          value={placed.variant}
                          onChange={(e) => setVariant(item.id, e.target.value)}
                          className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-2 py-1 text-xs text-neutral-200"
                        >
                          {item.variants.map((variant) => (
                            <option key={variant.id} value={variant.id}>
                              {variant.label}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </div>
                  );
                })}
              </fieldset>
            ))}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={!canCopy}
            onClick={copyWallpaperUrl}
            className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-black disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copied ? "Copied" : "Copy wallpaper URL"}
          </button>
          {canCopy && origin ? (
            <a
              href={wallpaperUrl(origin, config)}
              target="_blank"
              rel="noreferrer"
              className="text-center text-sm text-neutral-400 underline-offset-2 hover:text-white hover:underline"
            >
              Open PNG in a new tab
            </a>
          ) : (
            <p className="text-xs text-neutral-500">Set your birthday to copy a daily Shortcut URL.</p>
          )}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col items-center">
        <div
          className="relative overflow-hidden rounded-[2rem] border-8 border-neutral-800 bg-neutral-950 shadow-2xl"
          style={{ width: previewWidth, height: previewHeight }}
        >
          <div
            ref={phoneRef}
            className="absolute top-0 left-0 origin-top-left"
            style={{
              width: config.width,
              height: config.height,
              transform: `scale(${scale})`,
              cursor: layer === "bg" ? "grab" : "default",
            }}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <div className="absolute inset-0 overflow-hidden" onPointerDown={onBgPointerDown}>
              {demo ? (
                <div
                  className="absolute"
                  style={{
                    width: `${config.bgScale * 100}%`,
                    height: `${config.bgScale * 100}%`,
                    left: `${config.bgX}%`,
                    top: `${config.bgY}%`,
                    transform: "translate(-50%, -50%)",
                    backgroundImage: `linear-gradient(180deg, ${demo.from}, ${demo.to})`,
                  }}
                />
              ) : previewBg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewBg}
                  alt=""
                  draggable={false}
                  className="absolute object-cover"
                  style={{
                    width: `${config.bgScale * 100}%`,
                    height: `${config.bgScale * 100}%`,
                    left: `${config.bgX}%`,
                    top: `${config.bgY}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ) : (
                <div className="absolute inset-0 bg-[#111]" />
              )}
            </div>

            <div
              className={`absolute overflow-hidden ${layer === "filter" ? "cursor-grab" : "pointer-events-none"}`}
              style={{
                left: `${config.glass.x}%`,
                top: `${config.glass.y}%`,
                width: `${config.glass.w}%`,
                height: `${config.glass.h}%`,
                borderRadius: config.glass.radius,
                background: `rgba(255,255,255,${config.glass.opacity * 0.18})`,
                backdropFilter: `blur(${10 + config.glass.opacity * 20}px)`,
                WebkitBackdropFilter: `blur(${10 + config.glass.opacity * 20}px)`,
                boxShadow: "inset 0 0 0 3px rgba(255,255,255,0.28)",
                zIndex: layer === "filter" ? 20 : 3,
              }}
              onPointerDown={onGlassPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
            >
              <div
                className="absolute inset-0"
                style={{
                  opacity: config.glass.noise,
                  backgroundImage: "url(/demo/noise.svg)",
                  backgroundSize: "180px 180px",
                  mixBlendMode: "overlay",
                }}
              />
              {layer === "filter"
                ? (["nw", "ne", "sw", "se"] as const).map((corner) => (
                    <div
                      key={corner}
                      onPointerDown={(e) => onGlassResizeDown(e, corner)}
                      className="absolute h-14 w-14 rounded-full bg-orange-400"
                      style={{
                        top: corner.startsWith("n") ? -12 : undefined,
                        bottom: corner.startsWith("s") ? -12 : undefined,
                        left: corner.endsWith("w") ? -12 : undefined,
                        right: corner.endsWith("e") ? -12 : undefined,
                        cursor: `${corner}-resize`,
                      }}
                    />
                  ))
                : null}
            </div>

            {snap ? (
              <div
                className="pointer-events-none absolute inset-0 z-[4]"
                style={{
                  backgroundImage: `
                    linear-gradient(to right, rgba(255,165,0,0.38) 0 6px, transparent 6px),
                    linear-gradient(to bottom, rgba(255,165,0,0.38) 0 6px, transparent 6px)
                  `,
                  backgroundSize: `${GRID_STEP}% ${GRID_STEP}%`,
                  backgroundPosition: "50% 50%",
                }}
              />
            ) : null}

            <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-[18%] border-b border-dashed border-white/20 bg-black/20">
              <p className="pt-16 text-center text-sm tracking-widest text-white/50">iOS CLOCK</p>
            </div>

            {config.widgets.map((widget) => (
              <div
                key={widget.id}
                data-widget={widget.id}
                onPointerDown={(e) => onWidgetPointerDown(e, widget)}
                className={`absolute touch-none select-none ${layer === "text" ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${
                  selectedIds.includes(widget.id) ? "ring-8 ring-orange-400" : "ring-4 ring-white/20"
                }`}
                style={{
                  left: `${widget.x}%`,
                  top: `${widget.y}%`,
                  zIndex: widget.z + 10,
                }}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                <div className="pointer-events-none absolute right-0 bottom-full left-0 mb-4 w-max rounded-md bg-black/75 px-3 py-1 text-[48px] leading-none font-medium text-orange-300">
                  {widgetLabel(widget.id)}
                </div>
                <WidgetBody id={widget.id} variant={widget.variant} stats={stats} />
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          {layer === "text" && "Text layer. Shift-click to multi-select, then Align."}
          {layer === "filter" && "Filter layer. Drag the glass; use corners to resize."}
          {layer === "bg" && "BG layer. Drag to pan, use Size to scale."}
        </p>
      </section>
    </div>
  );
}
