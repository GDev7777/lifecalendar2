"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  clamp,
  CLOUD_STORAGE_KEY,
  DEFAULT_CONFIG,
  GRID_STEP,
  SAFE_AREAS,
  SNAP_STORAGE_KEY,
  STORAGE_KEY,
  TZ_PRESETS,
  UPLOAD_KEY_STORAGE_KEY,
  WIDGET_CATALOG,
  decodeConfig,
  defaultVariant,
  freeBand,
  isBlobUrl,
  isCloudId,
  isCloudKey,
  normalizeConfig,
  placed,
  snapFromCenter,
  wallpaperUrl,
  type CloudRef,
  type GlassLayer,
  type IslandBar,
  type PlacedWidget,
  type WallpaperConfig,
  type WidgetId,
} from "@/lib/config";
import { compressImage, extractPalette } from "@/lib/compress-image";
import { Backdrop, PieceContent, pieceBoxStyle, pieceData, pieceRowStyle } from "@/lib/compose";
import { IslandLayer } from "@/lib/island";
import { posFromPointer } from "@/lib/island-geometry";
import { snapBox, type Box, type Guide } from "@/lib/snap";
import { templateLayout, type TemplateId } from "@/lib/templates";
import { THEMES } from "@/lib/themes";
import { computeLifeStats, isBirthday, type LifeStats } from "@/lib/time";
import LinksPanel from "./LinksPanel";
import { BackdropPanel, GlassPanel, Inspector, LayoutTextTools, PiecesPanel, QuotesPanel, ThemesPanel, YouPanel, pieceLabel, type EditorApi, type ScreenAlign, type Tab } from "./panels";
import { buttonClass, Card, Chip, Hint, inputClass, Label, Logo, Note } from "./ui";

type ResizeCorner = "nw" | "ne" | "sw" | "se";
type DragState =
  | { kind: "widgets"; ids: WidgetId[]; origin: Record<string, { x: number; y: number }>; pointerX: number; pointerY: number; box: Box | null; others: Box[] }
  | { kind: "resize"; id: WidgetId; startSize: number; startWidth: number; pointerX: number; gain: number }
  | { kind: "island"; startPos: number; startAlong: number }
  | { kind: "glass"; grabX: number; grabY: number }
  | { kind: "glass-resize"; corner: ResizeCorner; start: GlassLayer; pointerX: number; pointerY: number }
  | { kind: "bg"; startX: number; startY: number; bgX: number; bgY: number };

type PendingImport = { config: WallpaperConfig; cloud: CloudRef | null };
type ApiJson = { id?: unknown; editKey?: unknown; url?: unknown; config?: unknown; error?: unknown };

const PALETTE_STORAGE_KEY = "lifecalendar-palette";

const DUMMY_STATS: LifeStats = {
  age: 25,
  life: 80,
  daysLived: 9000,
  daysLeft: 20000,
  totalDaysInLife: 80 * 365.25,
  daysInCurrentYear: 365,
  currentOngoingDayIndex: 100,
  daysLeftThisYear: 264,
  daysLeftThisWeek: 3,
  weekDayIndex: 3,
  today: "2026-04-11",
};

const TABS: { value: Tab; label: string; glyph: string }[] = [
  { value: "themes", label: "Themes", glyph: "◐" },
  { value: "pieces", label: "Pieces", glyph: "▦" },
  { value: "backdrop", label: "Backdrop", glyph: "▨" },
  { value: "glass", label: "Glass", glyph: "◧" },
  { value: "quotes", label: "Quotes", glyph: "❝" },
  { value: "you", label: "You", glyph: "☺" },
];

function pct(event: { clientX: number; clientY: number }, phone: HTMLDivElement) {
  const rect = phone.getBoundingClientRect();
  return { x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 };
}

/** An element's box in % of the phone screen. */
function boxOf(el: Element, phone: DOMRect): Box {
  const r = el.getBoundingClientRect();
  return { left: ((r.left - phone.left) / phone.width) * 100, top: ((r.top - phone.top) / phone.height) * 100, width: (r.width / phone.width) * 100, height: (r.height / phone.height) * 100 };
}

function union(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((b) => b.left));
  const top = Math.min(...boxes.map((b) => b.top));
  return { left, top, width: Math.max(...boxes.map((b) => b.left + b.width)) - left, height: Math.max(...boxes.map((b) => b.top + b.height)) - top };
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

function parseCloudRef(raw: string | null): CloudRef | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CloudRef> | null;
    const id = parsed?.id;
    const editKey = parsed?.editKey;
    return isCloudId(id) && isCloudKey(editKey) ? { id, editKey } : null;
  } catch {
    return null;
  }
}

function nearestTz(minutes: number): number {
  return TZ_PRESETS.reduce((best, tz) => (Math.abs(tz - minutes) < Math.abs(best - minutes) ? tz : best), TZ_PRESETS[0]);
}

async function readJson(res: Response): Promise<ApiJson> {
  try {
    const data: unknown = await res.json();
    return data && typeof data === "object" ? (data as ApiJson) : {};
  } catch {
    return {};
  }
}

function errorText(data: ApiJson, fallback: string): string {
  return typeof data.error === "string" && data.error ? data.error : fallback;
}

function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

type EditorProps = {
  /** Goes into every /api/life link as `key=` when the site has a password. */
  apiKey: string | null;
  /** True when SITE_PASSWORD is set, so there is a session to log out of. */
  canLogout: boolean;
};

export default function Editor({ apiKey, canLogout }: EditorProps) {
  const [config, setConfig] = useState<WallpaperConfig>(DEFAULT_CONFIG);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [importNote, setImportNote] = useState("");
  const [cloud, setCloud] = useState<CloudRef | null>(null);
  const [uploadKey, setUploadKey] = useState("");
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudNote, setCloudNote] = useState("");
  /** What the cloud copy holds, as JSON, once this session has loaded or saved it. */
  const [cloudSnapshot, setCloudSnapshot] = useState<{ json: string; at: number } | null>(null);
  const [selectedIds, setSelectedIds] = useState<WidgetId[]>([]);
  const [islandSelected, setIslandSelected] = useState(false);
  const [multi, setMulti] = useState(false);
  const [tab, setTab] = useState<Tab>("pieces");
  const [shareOpen, setShareOpen] = useState(false);
  const [bgNote, setBgNote] = useState("");
  const [bgBusy, setBgBusy] = useState(false);
  const [bgVersion, setBgVersion] = useState(0);
  const [photoPalette, setPhotoPalette] = useState<string[]>([]);
  const [origin, setOrigin] = useState("");
  const [gridOn, setGridOn] = useState(false);
  const [guidesOn, setGuidesOn] = useState(true);
  const [overlayOn, setOverlayOn] = useState(true);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [previewHeight, setPreviewHeight] = useState(600);
  const [toolbarPos, setToolbarPos] = useState<{ left: number; top: number } | null>(null);
  const [history, setHistory] = useState({ undo: 0, redo: 0 });
  const phoneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const configRef = useRef(config);
  const historyRef = useRef({ past: [] as WallpaperConfig[], future: [] as WallpaperConfig[], prev: config, timer: 0, skip: false, live: false });

  /** "text" drags pieces, "bg" pans the photo, "filter" moves the glass panel. */
  const mode = tab === "backdrop" ? "bg" : tab === "glass" ? "filter" : "text";

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // Undo history: every burst of changes (a drag, a slider sweep, typing) becomes one step.
  useEffect(() => {
    const h = historyRef.current;
    const prev = h.prev;
    h.prev = config;
    // The change that arrives together with `ready` is the saved layout loading, not an edit to undo.
    const live = h.live;
    h.live = ready;
    if (!ready || !live || prev === config) return;
    if (h.skip) {
      h.skip = false;
      return;
    }
    if (!h.timer) {
      h.past.push(prev);
      if (h.past.length > 80) h.past.shift();
      h.future = [];
      setHistory({ undo: h.past.length, redo: 0 });
    }
    window.clearTimeout(h.timer);
    h.timer = window.setTimeout(() => {
      h.timer = 0;
    }, 450);
  }, [config, ready]);

  const stepHistory = useCallback((dir: "undo" | "redo") => {
    const h = historyRef.current;
    const from = dir === "undo" ? h.past : h.future;
    const to = dir === "undo" ? h.future : h.past;
    const target = from.pop();
    if (!target) return;
    to.push(configRef.current);
    window.clearTimeout(h.timer);
    h.timer = 0;
    h.skip = true;
    setConfig(target);
    setSelectedIds((ids) => ids.filter((id) => target.widgets.some((w) => w.id === id)));
    setHistory({ undo: h.past.length, redo: h.future.length });
  }, []);

  useEffect(() => {
    const measure = () => {
      const h = window.innerHeight;
      setPreviewHeight(window.innerWidth < 1024 ? Math.round(clamp(h * 0.4, 240, 440)) : Math.round(clamp(h - 190, 420, 780)));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let stored: WallpaperConfig | null = null;
    const raw = readStorage(STORAGE_KEY);
    if (raw) {
      try {
        stored = normalizeConfig(JSON.parse(raw) as Partial<WallpaperConfig>);
      } catch {
        stored = null;
      }
    }
    if (stored) setConfig(stored);
    if (!stored?.birthday) setTab("you");
    setCloud(parseCloudRef(readStorage(CLOUD_STORAGE_KEY)));
    setUploadKey(readStorage(UPLOAD_KEY_STORAGE_KEY) ?? "");
    setGridOn(readStorage(SNAP_STORAGE_KEY) === "1");
    try {
      const palette: unknown = JSON.parse(readStorage(PALETTE_STORAGE_KEY) ?? "[]");
      if (Array.isArray(palette)) setPhotoPalette(palette.filter((c): c is string => typeof c === "string").slice(0, 5));
    } catch {
      /* no saved palette */
    }
    setOrigin(window.location.origin);

    const receive = (incoming: WallpaperConfig, ref: CloudRef | null) => {
      if (stored) {
        setPending({ config: incoming, cloud: ref });
        return;
      }
      setConfig(incoming);
      setTab("pieces");
      if (ref) {
        setCloud(ref);
        setCloudSnapshot({ json: JSON.stringify(incoming), at: Date.now() });
      }
    };

    const params = new URLSearchParams(window.location.search);
    const u = params.get("u");
    const k = params.get("k");
    const c = params.get("c");

    if (isCloudId(u) && isCloudKey(k)) {
      const ref: CloudRef = { id: u, editKey: k };
      fetch(`/api/config?u=${encodeURIComponent(u)}&k=${encodeURIComponent(k)}`)
        .then(async (res) => {
          const data = await readJson(res);
          if (!res.ok) throw new Error(errorText(data, `Could not load this link (${res.status})`));
          const incoming = normalizeConfig(data.config as Partial<WallpaperConfig>);
          if (!incoming.birthday) throw new Error("This link has no birthday set");
          return incoming;
        })
        .then((incoming) => {
          if (!cancelled) receive(incoming, ref);
        })
        .catch((err: unknown) => {
          if (!cancelled) setImportNote(err instanceof Error ? err.message : "Could not load this link");
        })
        .finally(() => {
          if (!cancelled) setReady(true);
        });
      return () => {
        cancelled = true;
      };
    }

    if (u !== null || k !== null) setImportNote("This edit link is incomplete or invalid.");
    if (c) {
      const incoming = decodeConfig(c);
      if (incoming) receive(incoming, null);
      else setImportNote("This link's layout could not be read.");
    }
    setReady(true);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (ready) writeStorage(STORAGE_KEY, JSON.stringify(config));
  }, [config, ready]);
  useEffect(() => {
    if (ready) writeStorage(SNAP_STORAGE_KEY, gridOn ? "1" : "0");
  }, [ready, gridOn]);
  useEffect(() => {
    if (ready) writeStorage(CLOUD_STORAGE_KEY, cloud ? JSON.stringify(cloud) : null);
  }, [cloud, ready]);
  useEffect(() => {
    if (ready) writeStorage(UPLOAD_KEY_STORAGE_KEY, uploadKey || null);
  }, [uploadKey, ready]);

  const stats = useMemo(
    () => (isBirthday(config.birthday) ? computeLifeStats(config.birthday, config.life, Date.now(), config.tz) : DUMMY_STATS),
    [config.birthday, config.life, config.tz],
  );
  const today = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);
  const tzOptions = useMemo(() => (TZ_PRESETS.includes(config.tz) ? TZ_PRESETS : [...TZ_PRESETS, config.tz].sort((a, b) => a - b)), [config.tz]);

  const update = useCallback((patch: Partial<WallpaperConfig>) => setConfig((prev) => ({ ...prev, ...patch })), []);
  const updateIsland = useCallback((patch: Partial<IslandBar>) => setConfig((prev) => ({ ...prev, island: { ...prev.island, ...patch } })), []);
  const patchPiece = useCallback(
    (id: WidgetId, patch: Partial<PlacedWidget>) => setConfig((prev) => ({ ...prev, widgets: prev.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)) })),
    [],
  );

  const select = (ids: WidgetId[]) => {
    setSelectedIds(ids);
    setIslandSelected(false);
    if (ids.length && mode !== "text") setTab("pieces");
  };

  const loadPending = () => {
    if (!pending) return;
    setConfig(pending.config);
    if (pending.cloud) {
      setCloud(pending.cloud);
      setCloudSnapshot({ json: JSON.stringify(pending.config), at: Date.now() });
    }
    setSelectedIds([]);
    setPending(null);
  };

  const saveConfig = useCallback(
    async (next: WallpaperConfig, ref: CloudRef | null): Promise<CloudRef | null> => {
      if (!isBirthday(next.birthday)) {
        setCloudNote("Set a birthday first");
        return null;
      }
      if (!uploadKey) {
        setCloudNote("Enter the upload key first.");
        return null;
      }
      setCloudBusy(true);
      setCloudNote("");
      try {
        const res = await fetch("/api/config", {
          method: "POST",
          headers: { "content-type": "application/json", "x-upload-key": uploadKey },
          body: JSON.stringify(ref ? { config: next, id: ref.id, editKey: ref.editKey } : { config: next }),
        });
        const data = await readJson(res);
        if (!res.ok) {
          setCloudNote(errorText(data, `Save failed (${res.status})`));
          return null;
        }
        if (ref) {
          setCloudNote("Saved to cloud. Your Shortcut picks it up within 5 minutes.");
          setCloudSnapshot({ json: JSON.stringify(next), at: Date.now() });
          return ref;
        }
        if (!isCloudId(data.id) || !isCloudKey(data.editKey)) {
          setCloudNote("Unexpected response from the server.");
          return null;
        }
        const created: CloudRef = { id: data.id, editKey: data.editKey };
        setCloud(created);
        setCloudSnapshot({ json: JSON.stringify(next), at: Date.now() });
        setCloudNote("Saved to cloud. Keep the edit link somewhere safe.");
        return created;
      } catch {
        setCloudNote("Could not reach the server.");
        return null;
      } finally {
        setCloudBusy(false);
      }
    },
    [uploadKey],
  );

  const forgetCloud = () => {
    if (!cloud) return;
    if (!window.confirm("Forget the cloud layout on this device? The wallpaper link keeps working; you will need the edit link to change it again.")) return;
    setCloud(null);
    setCloudSnapshot(null);
    setCloudNote("");
  };

  const togglePiece = (id: WidgetId, on: boolean, variant?: string) => {
    if (!on) {
      setSelectedIds((ids) => ids.filter((item) => item !== id));
      setConfig((prev) => ({ ...prev, widgets: prev.widgets.filter((w) => w.id !== id) }));
      return;
    }
    setConfig((prev) => {
      if (prev.widgets.some((w) => w.id === id)) return prev;
      const band = freeBand(prev.lock.widgets);
      const z = Math.max(0, ...prev.widgets.map((w) => w.z)) + 1;
      return { ...prev, widgets: [...prev.widgets, placed(id, { variant: variant ?? defaultVariant(id), y: Math.round((band.top + band.bottom) / 2 - 4), z })] };
    });
    setTab("pieces");
    setSelectedIds([id]);
    setIslandSelected(false);
  };

  const reorder = (id: WidgetId, dir: 1 | -1) =>
    setConfig((prev) => {
      const sorted = [...prev.widgets].sort((a, b) => a.z - b.z);
      const i = sorted.findIndex((w) => w.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= sorted.length) return prev;
      [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
      const z = new Map(sorted.map((w, n) => [w.id, n + 1]));
      return { ...prev, widgets: prev.widgets.map((w) => ({ ...w, z: z.get(w.id) ?? w.z })) };
    });

  const alignToScreen = (how: ScreenAlign) => {
    const phone = phoneRef.current;
    if (!phone) return;
    const rect = phone.getBoundingClientRect();
    const band = freeBand(config.lock.widgets);
    setConfig((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => {
        const el = selectedIds.includes(w.id) ? phone.querySelector(`[data-widget="${w.id}"]`) : null;
        if (!el) return w;
        const b = boxOf(el, rect);
        let { x, y } = w;
        if (how === "left") x += 6 - b.left;
        if (how === "center") x += 50 - b.width / 2 - b.left;
        if (how === "right") x += 94 - b.width - b.left;
        if (how === "top") y += band.top - b.top;
        if (how === "middle") y += (band.top + band.bottom) / 2 - b.height / 2 - b.top;
        if (how === "bottom") y += band.bottom - b.height - b.top;
        return { ...w, x: clamp(x, 0, 100), y: clamp(y, 0, 95) };
      }),
    }));
  };

  const applyTemplate = (id: TemplateId) => {
    setSelectedIds([]);
    setConfig((prev) => ({ ...prev, ...templateLayout(id, prev.lock.widgets) }));
  };

  const resetLayout = () => {
    if (!window.confirm("Reset the pieces, theme and bar to the default layout? Your birthday, photo and quotes stay.")) return;
    setSelectedIds([]);
    setConfig((prev) => ({ ...DEFAULT_CONFIG, birthday: prev.birthday, life: prev.life, tz: prev.tz, width: prev.width, height: prev.height, bg: prev.bg, quotes: prev.quotes, lock: prev.lock, ...templateLayout("dashboard", prev.lock.widgets) }));
  };

  const gridSnap = (n: number, max: number) => (gridOn ? snapFromCenter(n, max) : clamp(n, 0, max));

  const onWidgetPointerDown = (event: React.PointerEvent<HTMLDivElement>, widget: PlacedWidget) => {
    if (mode !== "text") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    setIslandSelected(false);
    if (multi || event.shiftKey || event.metaKey || event.ctrlKey) {
      setSelectedIds((ids) => (ids.includes(widget.id) ? ids.filter((id) => id !== widget.id) : [...ids, widget.id]));
      return;
    }
    const ids = selectedIds.includes(widget.id) ? selectedIds : [widget.id];
    setSelectedIds(ids);
    const point = pct(event, phone);
    const start: Record<string, { x: number; y: number }> = {};
    for (const item of config.widgets) if (ids.includes(item.id)) start[item.id] = { x: item.x, y: item.y };
    const rect = phone.getBoundingClientRect();
    const boxes = (wanted: boolean) =>
      config.widgets
        .filter((w) => ids.includes(w.id) === wanted)
        .map((w) => phone.querySelector(`[data-widget="${w.id}"]`))
        .filter((el): el is Element => el !== null)
        .map((el) => boxOf(el, rect));
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "widgets", ids, origin: start, pointerX: point.x, pointerY: point.y, box: union(boxes(true)), others: boxes(false) };
  };

  const onResizePointerDown = (event: React.PointerEvent<HTMLDivElement>, widget: PlacedWidget) => {
    const el = phoneRef.current?.querySelector(`[data-widget="${widget.id}"]`);
    if (!el) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    // A centred piece grows both ways, so its width changes twice as fast as the handle moves.
    const gain = widget.align === "center" ? 2 : widget.align === "right" ? -1 : 1;
    dragRef.current = { kind: "resize", id: widget.id, startSize: widget.size, startWidth: Math.max(1, el.getBoundingClientRect().width), pointerX: event.clientX, gain };
  };

  const onIslandPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== "text") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedIds([]);
    setIslandSelected(true);
    const point = pct(event, phone);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "island", startPos: config.island.pos, startAlong: posFromPointer(config.island.edge, point.x, point.y) };
  };

  const onGlassPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== "filter") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    const point = pct(event, phone);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "glass", grabX: point.x - config.glass.x, grabY: point.y - config.glass.y };
  };

  const onGlassResizeDown = (event: React.PointerEvent<HTMLDivElement>, corner: ResizeCorner) => {
    if (mode !== "filter") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    const point = pct(event, phone);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "glass-resize", corner, start: { ...config.glass }, pointerX: point.x, pointerY: point.y };
  };

  const onBgPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== "bg") {
      setSelectedIds([]);
      setIslandSelected(false);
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
      let dx = point.x - drag.pointerX;
      let dy = point.y - drag.pointerY;
      if (guidesOn && !event.altKey && drag.box) {
        const snapped = snapBox({ ...drag.box, left: drag.box.left + dx, top: drag.box.top + dy }, drag.others, { band: freeBand(configRef.current.lock.widgets) });
        dx += snapped.dx;
        dy += snapped.dy;
        setGuides(snapped.guides);
      } else {
        setGuides((g) => (g.length ? [] : g));
      }
      setConfig((prev) => ({
        ...prev,
        widgets: prev.widgets.map((w) => {
          const start = drag.origin[w.id];
          return start ? { ...w, x: gridSnap(start.x + dx, 100), y: gridSnap(start.y + dy, 95) } : w;
        }),
      }));
      return;
    }
    if (drag.kind === "resize") {
      const width = drag.startWidth + (event.clientX - drag.pointerX) * drag.gain;
      patchPiece(drag.id, { size: clamp(drag.startSize * Math.max(0.1, width / drag.startWidth), 0.4, 2.5) });
      return;
    }
    if (drag.kind === "island") {
      const along = posFromPointer(configRef.current.island.edge, point.x, point.y);
      updateIsland({ pos: clamp(drag.startPos + along - drag.startAlong, 0, 100) });
      return;
    }
    if (drag.kind === "glass") {
      setConfig((prev) => ({ ...prev, glass: { ...prev.glass, x: gridSnap(point.x - drag.grabX, 90), y: gridSnap(point.y - drag.grabY, 90) } }));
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
    setConfig((prev) => ({ ...prev, bgX: clamp(drag.bgX + dx, 0, 100), bgY: clamp(drag.bgY + dy, 0, 100) }));
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const target = event.target;
    if (target instanceof Element && target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
    dragRef.current = null;
    setGuides([]);
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!uploadKey) {
      setBgNote("Enter the upload key first: open Share, then Cloud.");
      return;
    }
    setBgBusy(true);
    setBgNote("");
    try {
      const ref = cloud ?? (await saveConfig(configRef.current, null));
      if (!ref) {
        setBgNote("Photo upload needs a cloud layout. Open Share to see what went wrong.");
        return;
      }
      let compressed: Blob;
      try {
        compressed = await compressImage(file);
      } catch {
        setBgNote("Could not read that image. Try a JPEG or PNG.");
        return;
      }
      const body = new FormData();
      body.append("file", compressed, "bg.jpg");
      body.append("id", ref.id);
      body.append("editKey", ref.editKey);
      const res = await fetch("/api/bg", { method: "POST", headers: { "x-upload-key": uploadKey }, body });
      const data = await readJson(res);
      if (!res.ok || typeof data.url !== "string" || !isBlobUrl(data.url)) {
        setBgNote(errorText(data, "Upload failed."));
        return;
      }
      const palette = await extractPalette(compressed).catch(() => [] as string[]);
      setPhotoPalette(palette);
      writeStorage(PALETTE_STORAGE_KEY, JSON.stringify(palette));
      const next: WallpaperConfig = { ...configRef.current, theme: "photo", bg: data.url, bgScale: 1, bgX: 50, bgY: 50 };
      setBgVersion(Date.now());
      setConfig(next);
      const saved = await saveConfig(next, ref);
      setBgNote(saved ? "Photo uploaded and saved to cloud." : "Photo uploaded. Save to cloud so the wallpaper link uses it.");
    } catch {
      setBgNote("Upload failed. Check your connection and try again.");
    } finally {
      setBgBusy(false);
    }
  };

  const toggleGrid = () => {
    const next = !gridOn;
    setGridOn(next);
    if (next) setConfig((prev) => ({ ...prev, widgets: prev.widgets.map((w) => ({ ...w, x: snapFromCenter(w.x, 100), y: snapFromCenter(w.y, 95) })) }));
  };

  const useMyZone = () => update({ tz: nearestTz(-new Date().getTimezoneOffset()) });

  // Keyboard: arrows nudge, Delete removes, Ctrl+Z / Ctrl+Shift+Z undo and redo, Escape deselects.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const meta = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (meta && (key === "z" || key === "y")) {
        event.preventDefault();
        stepHistory(key === "y" || event.shiftKey ? "redo" : "undo");
        return;
      }
      if (event.key === "Escape") {
        setSelectedIds([]);
        setIslandSelected(false);
        return;
      }
      if (!selectedIds.length) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        setConfig((prev) => ({ ...prev, widgets: prev.widgets.filter((w) => !selectedIds.includes(w.id)) }));
        setSelectedIds([]);
        return;
      }
      const step = event.shiftKey ? 2 : 0.25;
      const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const delta = move[event.key];
      if (!delta) return;
      event.preventDefault();
      setConfig((prev) => ({ ...prev, widgets: prev.widgets.map((w) => (selectedIds.includes(w.id) ? { ...w, x: clamp(w.x + delta[0], 0, 100), y: clamp(w.y + delta[1], 0, 95) } : w)) }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedIds, stepHistory]);

  const single = selectedIds.length === 1 ? config.widgets.find((w) => w.id === selectedIds[0]) : undefined;

  // The small toolbar that floats above the selected piece.
  useLayoutEffect(() => {
    const place = () => {
      const canvas = canvasRef.current;
      const el = single && mode === "text" ? phoneRef.current?.querySelector(`[data-widget="${single.id}"]`) : null;
      if (!canvas || !el) return setToolbarPos(null);
      const c = canvas.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const next = { left: Math.round(clamp(r.left + r.width / 2 - c.left, 150, Math.max(150, c.width - 150))), top: Math.round(Math.max(6, r.top - c.top - 50)) };
      setToolbarPos((prev) => (prev && prev.left === next.left && prev.top === next.top ? prev : next));
    };
    place();
  }, [single, mode, config, previewHeight]);

  const previewWidth = previewHeight * (config.width / config.height);
  const scale = previewWidth / config.width;
  const canShare = isBirthday(config.birthday);
  const photoSrc = isBlobUrl(config.bg) ? (bgVersion ? `${config.bg}?v=${bgVersion}` : config.bg) : "";
  const data = pieceData(config, stats);
  const lightBackdrop = Boolean(THEMES[config.theme].light);
  const ios = lightBackdrop ? "#1c1a17" : "#ffffff";
  const widgetRow = config.lock.widgets === "top" ? SAFE_AREAS.widgetsTop : config.lock.widgets === "bottom" ? SAFE_AREAS.widgetsBottom : null;
  const downloadUrl = canShare && origin ? wallpaperUrl(origin, config, apiKey) : "";

  const configJson = JSON.stringify(config);
  const status = cloudBusy
    ? { text: "Saving…", dot: "bg-zinc-300" }
    : cloudSnapshot && cloudSnapshot.json === configJson
      ? { text: `Saved to cloud · ${clockTime(cloudSnapshot.at)}`, dot: "bg-green-500" }
      : cloudSnapshot
        ? { text: "Changes not in the cloud yet", dot: "bg-amber-500" }
        : cloud
          ? { text: "Cloud layout linked", dot: "bg-green-500" }
          : { text: "Saved on this device", dot: "bg-zinc-300" };

  const api: EditorApi = {
    config,
    stats,
    set: setConfig,
    update,
    updateIsland,
    selectedIds,
    select,
    goto: setTab,
    togglePiece,
    patchPiece,
    reorder,
    alignToScreen,
    applyTemplate,
    resetLayout,
    onUpload: (file) => void onUpload(file),
    bgBusy,
    bgNote,
    photoSrc,
    photoPalette,
    guidesOn,
    setGuidesOn,
    overlayOn,
    setOverlayOn,
    gridOn,
    toggleGrid,
    today,
    tzOptions,
    useMyZone,
  };

  const panel =
    tab === "themes" ? <ThemesPanel api={api} /> : tab === "pieces" ? <PiecesPanel api={api} /> : tab === "backdrop" ? <BackdropPanel api={api} /> : tab === "glass" ? <GlassPanel api={api} /> : tab === "quotes" ? <QuotesPanel api={api} /> : <YouPanel api={api} />;

  const banner = (
    <>
      {pending ? (
        <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm font-semibold text-zinc-900">This link has a layout. Load it?</p>
          <p className="mt-0.5 text-xs text-zinc-500">Replaces your saved one.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={loadPending} className={buttonClass("primary", "px-3 py-1.5 text-xs")}>
              Load layout
            </button>
            <button type="button" onClick={() => setPending(null)} className={buttonClass("secondary", "px-3 py-1.5 text-xs")}>
              Ignore
            </button>
          </div>
        </div>
      ) : null}
      {importNote ? (
        <div className="mb-4">
          <Note>{importNote}</Note>
        </div>
      ) : null}
    </>
  );

  const iconButton = "flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-sm text-zinc-800 hover:border-zinc-400 disabled:opacity-35";
  const toolButton = "flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-sm text-zinc-700 hover:bg-zinc-100";

  return (
    <div className="flex h-dvh flex-col bg-zinc-100 text-zinc-900">
      <header className="z-40 flex h-14 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-3 lg:px-4">
        <Logo />
        <span className="hidden text-sm font-semibold sm:block">Life Calendar</span>
        <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!history.undo} onClick={() => stepHistory("undo")} className={`${iconButton} ml-2`}>
          ↶
        </button>
        <button type="button" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!history.redo} onClick={() => stepHistory("redo")} className={iconButton}>
          ↷
        </button>
        <div className="ml-2 hidden items-center gap-2 lg:flex">
          <Chip on={guidesOn} onClick={() => setGuidesOn(!guidesOn)}>
            ⌖ Smart guides
          </Chip>
          <Chip on={overlayOn} onClick={() => setOverlayOn(!overlayOn)}>
            ◱ iOS overlay
          </Chip>
        </div>
        <span className="flex-1" />
        <span className="hidden items-center gap-2 text-xs text-zinc-500 md:flex">
          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
          {status.text}
        </span>
        {downloadUrl ? (
          <a href={downloadUrl} download="life-calendar.png" className={buttonClass("secondary", "hidden md:inline-flex")}>
            ↓ Download PNG
          </a>
        ) : null}
        <button type="button" onClick={() => setShareOpen(true)} className={buttonClass("primary")}>
          Share
        </button>
        {canLogout ? (
          <form method="post" action="/api/logout" className="hidden lg:block">
            <button type="submit" className={buttonClass("ghost", "px-2")}>
              Log out
            </button>
          </form>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <nav aria-label="Sections" className="hidden w-[76px] shrink-0 flex-col gap-1 border-r border-zinc-200 bg-white p-2 lg:flex">
          {TABS.map((t) => (
            <button key={t.value} type="button" aria-pressed={tab === t.value} onClick={() => setTab(t.value)} className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 ${tab === t.value ? "bg-zinc-900 text-white" : "text-zinc-500 hover:bg-zinc-100"}`}>
              <span className="text-lg leading-none">{t.glyph}</span>
              <span className="text-[10px] font-semibold">{t.label}</span>
            </button>
          ))}
        </nav>
        <aside className="hidden w-[312px] shrink-0 overflow-y-auto border-r border-zinc-200 bg-white p-4 lg:block">
          {banner}
          {panel}
        </aside>

        <section ref={canvasRef} className="relative flex shrink-0 flex-col items-center justify-center gap-3 overflow-hidden py-3 lg:min-h-0 lg:flex-1 lg:py-0">
          <div className="relative overflow-hidden rounded-[2rem] border-8 border-zinc-900 bg-zinc-950 shadow-2xl" style={{ width: previewWidth + 16, height: previewHeight + 16 }}>
            <div
              ref={phoneRef}
              className="absolute top-0 left-0 origin-top-left"
              style={{ width: config.width, height: config.height, transform: `scale(${scale})`, cursor: mode === "bg" ? "grab" : "default", fontFamily: "WallpaperSans, sans-serif", fontSynthesis: "none" }}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <div className="absolute inset-0 touch-none overflow-hidden" onPointerDown={onBgPointerDown}>
                <Backdrop config={config} photoSrc={photoSrc || undefined} />
              </div>

              {config.glass.on ? (
                <div
                  className={`absolute touch-none overflow-hidden ${mode === "filter" ? "cursor-grab" : "pointer-events-none"}`}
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
                    zIndex: mode === "filter" ? 90 : 3,
                  }}
                  onPointerDown={onGlassPointerDown}
                >
                  <div className="absolute inset-0" style={{ opacity: config.glass.noise, backgroundImage: "url(/demo/noise.svg)", backgroundSize: "180px 180px", mixBlendMode: "overlay" }} />
                  {mode === "filter"
                    ? (["nw", "ne", "sw", "se"] as const).map((corner) => (
                        <div
                          key={corner}
                          onPointerDown={(e) => onGlassResizeDown(e, corner)}
                          className="absolute h-14 w-14 touch-none rounded-full border-[6px] border-blue-500 bg-white"
                          style={{ top: corner.startsWith("n") ? -12 : undefined, bottom: corner.startsWith("s") ? -12 : undefined, left: corner.endsWith("w") ? -12 : undefined, right: corner.endsWith("e") ? -12 : undefined, cursor: `${corner}-resize` }}
                        />
                      ))
                    : null}
                </div>
              ) : null}

              {gridOn ? (
                <div
                  className="pointer-events-none absolute inset-0 z-[4]"
                  style={{
                    backgroundImage: "linear-gradient(to right, rgba(59,130,246,0.35) 0 4px, transparent 4px), linear-gradient(to bottom, rgba(59,130,246,0.35) 0 4px, transparent 4px)",
                    backgroundSize: `${GRID_STEP}% ${GRID_STEP}%`,
                    backgroundPosition: "50% 50%",
                  }}
                />
              ) : null}

              {[...config.widgets]
                .sort((a, b) => a.z - b.z)
                .map((widget) => {
                  const selected = selectedIds.includes(widget.id);
                  return (
                    <div key={widget.id} className="pointer-events-none" style={{ ...pieceRowStyle(widget), zIndex: widget.z + 10 }}>
                      <div
                        data-widget={widget.id}
                        onPointerDown={(e) => onWidgetPointerDown(e, widget)}
                        className={`relative touch-none select-none ${mode === "text" ? "pointer-events-auto cursor-grab active:cursor-grabbing" : ""}`}
                        style={{ ...pieceBoxStyle(widget), ...(selected ? { outline: `${6 / widget.size}px solid #3b82f6`, outlineOffset: 16 / widget.size, borderRadius: 10 } : {}) }}
                      >
                        <PieceContent widget={widget} config={config} stats={stats} data={data} />
                        {selected && single ? (
                          <div
                            onPointerDown={(e) => onResizePointerDown(e, widget)}
                            title="Drag to resize"
                            className="absolute touch-none rounded-md border-blue-500 bg-white"
                            style={{
                              width: 44 / widget.size,
                              height: 44 / widget.size,
                              borderWidth: 7 / widget.size,
                              bottom: -38 / widget.size,
                              ...(widget.align === "right" ? { left: -38 / widget.size, cursor: "nesw-resize" } : { right: -38 / widget.size, cursor: "nwse-resize" }),
                            }}
                          />
                        ) : null}
                      </div>
                    </div>
                  );
                })}

              <div className="pointer-events-none absolute inset-0" style={{ zIndex: 60 }}>
                <IslandLayer config={config} stats={stats} mode="preview" quote={data.quote.text} interactive={{ onPointerDown: onIslandPointerDown, active: mode === "text", selected: islandSelected && mode === "text" }} />
              </div>

              {overlayOn ? (
                <div className="pointer-events-none absolute inset-0" style={{ zIndex: 70, color: ios, fontFamily: "system-ui, sans-serif" }}>
                  <p className="absolute inset-x-0 text-center font-semibold opacity-80" style={{ top: `${SAFE_AREAS.date.top + 0.4}%`, fontSize: config.width * 0.044, lineHeight: 1 }}>
                    Fri 11 Dec
                  </p>
                  <p className="absolute inset-x-0 text-center font-semibold opacity-85" style={{ top: `${SAFE_AREAS.clock.top + 0.6}%`, fontSize: config.width * 0.25, lineHeight: 1 }}>
                    8:39
                  </p>
                  {widgetRow
                    ? [6, 52].map((left) => (
                        <div
                          key={left}
                          className="absolute rounded-[48px]"
                          style={{ left: `${left}%`, width: "42%", top: `${widgetRow.top + 0.4}%`, height: `${widgetRow.bottom - widgetRow.top - 0.8}%`, backgroundColor: lightBackdrop ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.18)" }}
                        >
                          <span className="absolute top-[34%] left-[12%] block h-[9%] w-[46%] rounded-full bg-current opacity-60" />
                          <span className="absolute top-[56%] left-[12%] block h-[7%] w-[30%] rounded-full bg-current opacity-35" />
                        </div>
                      ))
                    : null}
                  {[SAFE_AREAS.buttons.left[0], SAFE_AREAS.buttons.right[0]].map((left) => (
                    <div key={left} className="absolute rounded-full bg-black/35" style={{ left: `${left}%`, top: `${SAFE_AREAS.buttons.top}%`, width: "18%", aspectRatio: "1" }} />
                  ))}
                  <div className="absolute rounded-full bg-current opacity-85" style={{ left: "33%", width: "34%", bottom: "0.9%", height: config.width * 0.012 }} />
                </div>
              ) : null}

              <div className="pointer-events-none absolute inset-0" style={{ zIndex: 80 }}>
                {guides.map((g, i) =>
                  g.axis === "x" ? (
                    <div key={i} className="absolute top-0 h-full bg-pink-500" style={{ left: `${g.at}%`, width: 5 }} />
                  ) : g.axis === "y" ? (
                    <div key={i} className="absolute left-0 w-full bg-pink-500" style={{ top: `${g.at}%`, height: 5 }} />
                  ) : (
                    <div key={i} className="absolute bg-pink-500" style={{ left: `${g.x}%`, top: `${g.from}%`, height: `${g.to - g.from}%`, width: 5 }}>
                      <span className="absolute top-1/2 left-4 -translate-y-1/2 rounded-xl bg-pink-500 px-3 py-1 text-[38px] leading-none font-bold text-white">{g.label}</span>
                    </div>
                  ),
                )}
                {guides.map((g, i) =>
                  g.axis !== "gap" && g.label ? (
                    <span key={`l${i}`} className="absolute rounded-xl bg-pink-500 px-3 py-1 text-[38px] leading-none font-bold whitespace-nowrap text-white" style={g.axis === "x" ? { left: `${g.at + 1.5}%`, top: "88%" } : { left: "3%", top: `${g.at + 0.5}%` }}>
                      {g.label}
                    </span>
                  ) : null,
                )}
              </div>
            </div>
          </div>

          {toolbarPos && single ? (
            <div className="absolute z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-zinc-200 bg-white p-1 shadow-lg" style={{ left: toolbarPos.left, top: toolbarPos.top }}>
              <select aria-label="Design" value={single.variant} onChange={(e) => patchPiece(single.id, { variant: e.target.value })} className="h-7 rounded-full bg-transparent pr-1 pl-2.5 text-xs font-semibold text-zinc-900 outline-none">
                {(WIDGET_CATALOG.find((i) => i.id === single.id)?.variants ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              <span className="mx-0.5 h-5 w-px bg-zinc-200" />
              <button type="button" aria-label="Smaller" onClick={() => patchPiece(single.id, { size: clamp(single.size - 0.1, 0.4, 2.5) })} className={toolButton}>
                −
              </button>
              <span className="w-10 text-center text-xs text-zinc-700 tabular-nums">{`${Math.round(single.size * 100)}%`}</span>
              <button type="button" aria-label="Bigger" onClick={() => patchPiece(single.id, { size: clamp(single.size + 0.1, 0.4, 2.5) })} className={toolButton}>
                +
              </button>
              <span className="mx-0.5 h-5 w-px bg-zinc-200" />
              <button type="button" aria-label="Bring forward" title="Bring forward" onClick={() => reorder(single.id, 1)} className={toolButton}>
                ⤒
              </button>
              <button type="button" aria-label="Send back" title="Send back" onClick={() => reorder(single.id, -1)} className={toolButton}>
                ⤓
              </button>
              <span className="mx-0.5 h-5 w-px bg-zinc-200" />
              <button type="button" aria-label={`Remove ${pieceLabel(single.id)}`} title="Remove" onClick={() => togglePiece(single.id, false)} className={`${toolButton} text-red-600`}>
                ✕
              </button>
            </div>
          ) : null}

          <p className="hidden text-center text-xs text-zinc-400 lg:block">
            {mode === "bg" ? "Drag on the phone to move the photo" : mode === "filter" ? "Drag the glass panel; its corners resize it" : "Drag to move · corner handle resizes · arrow keys nudge · Ctrl+Z undo · hold Alt to ignore guides"}
          </p>
          <div className="absolute right-3 bottom-3 flex gap-2 lg:hidden">
            <Chip on={multi} onClick={() => setMulti(!multi)}>
              Multi-select
            </Chip>
          </div>
        </section>

        <aside className="hidden w-[324px] shrink-0 overflow-y-auto border-l border-zinc-200 bg-white p-5 lg:block">
          <Inspector api={api} />
        </aside>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-t-3xl border-t border-zinc-200 bg-white p-4 lg:hidden">
          {selectedIds.length && mode === "text" ? (
            <Inspector api={api} onDone={() => setSelectedIds([])} />
          ) : (
            <>
              {banner}
              {panel}
              {tab === "pieces" ? (
                <div className="mt-6 border-t border-zinc-200 pt-5">
                  <Inspector api={api} />
                </div>
              ) : null}
            </>
          )}
        </div>
        <nav aria-label="Sections" className="flex h-16 shrink-0 border-t border-zinc-200 bg-white lg:hidden">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={tab === t.value}
              onClick={() => {
                setTab(t.value);
                setSelectedIds([]);
              }}
              className={`flex flex-1 flex-col items-center justify-center gap-1 ${tab === t.value ? "text-zinc-900" : "text-zinc-400"}`}
            >
              <span className="text-base leading-none">{t.glyph}</span>
              <span className="text-[10px] font-semibold">{t.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {shareOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={() => setShareOpen(false)}>
          <div role="dialog" aria-label="Share" className="h-full w-full max-w-[430px] space-y-4 overflow-y-auto bg-zinc-100 p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Share</h2>
              <button type="button" aria-label="Close" onClick={() => setShareOpen(false)} className={iconButton}>
                ✕
              </button>
            </div>
            <Card
              title="Cloud"
              right={
                <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                  {status.text}
                </span>
              }
            >
              <div className="space-y-3">
                <label className="block">
                  <Label>Upload key</Label>
                  <input type="password" autoComplete="off" value={uploadKey} onChange={(e) => setUploadKey(e.target.value)} className={inputClass} />
                  <Hint className="mt-1.5">Ask the person who hosts this for the key. Needed to save to cloud or upload a photo.</Hint>
                </label>
                <button type="button" disabled={!canShare || cloudBusy} onClick={() => void saveConfig(config, cloud)} className={buttonClass("primary", "w-full")}>
                  {cloudBusy ? "Saving…" : "Save to cloud"}
                </button>
                {!canShare ? <Hint>Set your birthday (the You tab) to save.</Hint> : null}
                {cloudNote ? <Note>{cloudNote}</Note> : null}
                {cloud ? (
                  <button type="button" onClick={forgetCloud} className="block w-full text-center text-xs text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline">
                    Forget cloud layout on this device
                  </button>
                ) : null}
              </div>
            </Card>
            <LinksPanel origin={origin} config={config} cloud={cloud} canShare={canShare} apiKey={apiKey} />
            <LayoutTextTools api={api} origin={origin} onApplied={() => setShareOpen(false)} />
            {canLogout ? (
              <form method="post" action="/api/logout">
                <button type="submit" className={buttonClass("secondary", "w-full")}>
                  Log out
                </button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
