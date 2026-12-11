"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clamp,
  CLOUD_STORAGE_KEY,
  DEFAULT_CONFIG,
  DEMO_BACKGROUNDS,
  GRID_STEP,
  ISLAND_VARIANT,
  isBlobUrl,
  isCloudId,
  isCloudKey,
  normalizeConfig,
  SCREEN_PRESETS,
  SNAP_STORAGE_KEY,
  STORAGE_KEY,
  TZ_PRESETS,
  UPLOAD_KEY_STORAGE_KEY,
  WIDGET_CATALOG,
  WIDGET_CATEGORIES,
  decodeConfig,
  defaultVariant,
  formatTz,
  num,
  snapFromCenter,
  type CloudRef,
  type EditorLayer,
  type GlassLayer,
  type IslandBar,
  type PlacedWidget,
  type WallpaperConfig,
  type WidgetId,
} from "@/lib/config";
import { compressImage } from "@/lib/compress-image";
import { IslandLayer } from "@/lib/island";
import { islandHasQuote, islandWidgets, posFromPointer } from "@/lib/island-geometry";
import { computeLifeStats, isBirthday, type LifeStats } from "@/lib/time";
import { WidgetBody } from "@/lib/widgets";
import LinksPanel from "./LinksPanel";
import { buttonClass, Card, Hint, inputClass, Label, Logo, Note, SectionTitle, Segmented, Slider, Switch } from "./ui";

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
  | { kind: "bg"; startX: number; startY: number; bgX: number; bgY: number }
  | { kind: "island"; startPos: number; startAlong: number };

/** The iPhone layout's sheet tabs. BG, Filter and Text also pick the editable layer. */
type MobileTab = "you" | EditorLayer | "share";

type PendingImport = { config: WallpaperConfig; cloud: CloudRef | null };

type ApiJson = { id?: unknown; editKey?: unknown; url?: unknown; config?: unknown; error?: unknown };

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
};

const ALIGN_BUTTONS: { mode: AlignMode; label: string; glyph: string }[] = [
  { mode: "left", label: "Align left", glyph: "⇤" },
  { mode: "center", label: "Align center", glyph: "↔" },
  { mode: "right", label: "Align right", glyph: "⇥" },
  { mode: "top", label: "Align top", glyph: "⤒" },
  { mode: "middle", label: "Align middle", glyph: "↕" },
  { mode: "bottom", label: "Align bottom", glyph: "⤓" },
];

const MOBILE_TABS: { value: MobileTab; label: string }[] = [
  { value: "you", label: "You" },
  { value: "bg", label: "BG" },
  { value: "filter", label: "Filter" },
  { value: "text", label: "Text" },
  { value: "share", label: "Share" },
];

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
  return TZ_PRESETS.reduce(
    (best, tz) => (Math.abs(tz - minutes) < Math.abs(best - minutes) ? tz : best),
    TZ_PRESETS[0],
  );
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
  const [layer, setLayer] = useState<EditorLayer>("text");
  const [mobileTab, setMobileTab] = useState<MobileTab>("you");
  const [showSharePreview, setShowSharePreview] = useState(false);
  const [bgNote, setBgNote] = useState("");
  const [bgBusy, setBgBusy] = useState(false);
  const [bgVersion, setBgVersion] = useState(0);
  const [origin, setOrigin] = useState("");
  const [snap, setSnap] = useState(false);
  const [previewHeight, setPreviewHeight] = useState(640);
  const phoneRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const configRef = useRef(config);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    const measure = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setPreviewHeight(w < 1024 ? Math.round(clamp(h * 0.42, 260, 460)) : Math.round(clamp(h - 220, 480, 760)));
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
    if (stored?.birthday) setMobileTab("text");
    setCloud(parseCloudRef(readStorage(CLOUD_STORAGE_KEY)));
    setUploadKey(readStorage(UPLOAD_KEY_STORAGE_KEY) ?? "");
    setSnap(readStorage(SNAP_STORAGE_KEY) === "1");
    setOrigin(window.location.origin);

    const receive = (incoming: WallpaperConfig, ref: CloudRef | null) => {
      if (stored) {
        setPending({ config: incoming, cloud: ref });
        setMobileTab("you");
        return;
      }
      setConfig(incoming);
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

    if (u !== null || k !== null) {
      setImportNote("This edit link is incomplete or invalid.");
    }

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
    if (!ready) return;
    writeStorage(STORAGE_KEY, JSON.stringify(config));
  }, [config, ready]);

  useEffect(() => {
    if (!ready) return;
    writeStorage(SNAP_STORAGE_KEY, snap ? "1" : "0");
  }, [ready, snap]);

  useEffect(() => {
    if (!ready) return;
    writeStorage(CLOUD_STORAGE_KEY, cloud ? JSON.stringify(cloud) : null);
  }, [cloud, ready]);

  useEffect(() => {
    if (!ready) return;
    writeStorage(UPLOAD_KEY_STORAGE_KEY, uploadKey || null);
  }, [uploadKey, ready]);

  const stats = useMemo(
    () =>
      isBirthday(config.birthday)
        ? computeLifeStats(config.birthday, config.life, Date.now(), config.tz)
        : DUMMY_STATS,
    [config.birthday, config.life, config.tz],
  );

  const today = useMemo(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
  }, []);

  const tzOptions = useMemo(
    () => (TZ_PRESETS.includes(config.tz) ? TZ_PRESETS : [...TZ_PRESETS, config.tz].sort((a, b) => a - b)),
    [config.tz],
  );

  const enabled = useMemo(() => new Set(config.widgets.map((w) => w.id)), [config.widgets]);

  const update = useCallback((patch: Partial<WallpaperConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateIsland = useCallback((patch: Partial<IslandBar>) => {
    setConfig((prev) => ({ ...prev, island: { ...prev.island, ...patch } }));
  }, []);

  const maybeSnap = (n: number, max: number) => (snap ? snapFromCenter(n, max) : clamp(n, 0, max));

  const chooseTab = (tab: MobileTab) => {
    setMobileTab(tab);
    if (tab === "bg" || tab === "filter" || tab === "text") setLayer(tab);
  };

  const chooseLayer = (next: EditorLayer) => {
    setLayer(next);
    setMobileTab(next);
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
          setCloudNote("Saved to cloud.");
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

  const saveToCloud = async () => {
    const saved = await saveConfig(config, cloud);
    // On the phone the cloud notes live in the Share tab: go there when something needs attention.
    if (!saved) setMobileTab("share");
  };

  const forgetCloud = () => {
    if (!cloud) return;
    if (!window.confirm("Forget the cloud layout on this device? The wallpaper link keeps working; you will need the edit link to change it again.")) return;
    setCloud(null);
    setCloudSnapshot(null);
    setCloudNote("");
  };

  const toggleWidget = (id: WidgetId, on: boolean, variant?: string) => {
    if (!on) setSelectedIds((ids) => ids.filter((item) => item !== id));
    setConfig((prev) => {
      if (!on) return { ...prev, widgets: prev.widgets.filter((w) => w.id !== id) };
      if (prev.widgets.some((w) => w.id === id)) return prev;
      const z = Math.max(0, ...prev.widgets.map((w) => w.z)) + 1;
      return {
        ...prev,
        widgets: [
          ...prev.widgets,
          {
            id,
            variant: variant ?? defaultVariant(id),
            x: maybeSnap(20, 90),
            y: maybeSnap(40, 90),
            z,
          },
        ],
      };
    });
  };

  const setVariant = (id: WidgetId, variant: string) => {
    if (variant === ISLAND_VARIANT) setSelectedIds((ids) => ids.filter((item) => item !== id));
    setConfig((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, variant } : w)),
    }));
  };

  /** Picking a design for a piece that is off turns it on with that design. */
  const choosePiece = (id: WidgetId, variant: string) => {
    if (enabled.has(id)) setVariant(id, variant);
    else toggleWidget(id, true, variant);
  };

  const alignSelection = (mode: AlignMode) => {
    const phone = phoneRef.current;
    if (!phone) return;
    const ids = selectedIds.length ? selectedIds : config.widgets.map((w) => w.id);
    const phoneRect = phone.getBoundingClientRect();
    setConfig((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => {
        if (!ids.includes(w.id) || w.variant === ISLAND_VARIANT) return w;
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
        return { ...w, x: clamp(x, 0, 90), y: clamp(y, 0, 90) };
      }),
    }));
  };

  const onWidgetPointerDown = (event: React.PointerEvent<HTMLDivElement>, widget: PlacedWidget) => {
    if (layer !== "text") return;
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
    const origin: Record<string, { x: number; y: number }> = {};
    for (const item of config.widgets) {
      if (ids.includes(item.id)) origin[item.id] = { x: item.x, y: item.y };
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: "widgets", ids, origin, pointerX: point.x, pointerY: point.y };
  };

  const onIslandPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (layer !== "text") return;
    const phone = phoneRef.current;
    if (!phone) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedIds([]);
    setIslandSelected(true);
    const point = pct(event, phone);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      kind: "island",
      startPos: config.island.pos,
      startAlong: posFromPointer(config.island.edge, point.x, point.y),
    };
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
      if (layer === "text") {
        setSelectedIds([]);
        setIslandSelected(false);
      }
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

    if (drag.kind === "island") {
      const along = posFromPointer(configRef.current.island.edge, point.x, point.y);
      updateIsland({ pos: clamp(drag.startPos + along - drag.startAlong, 0, 100) });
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
    if (!dragRef.current) return;
    const target = event.target;
    if (target instanceof Element && target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!uploadKey) {
      setBgNote("Enter the upload key first (in the Cloud section).");
      return;
    }
    setBgBusy(true);
    setBgNote("");
    try {
      const ref = cloud ?? (await saveConfig(configRef.current, null));
      if (!ref) {
        setBgNote("Photo upload needs a cloud layout. See the Cloud section for what went wrong.");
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
      const latest = configRef.current;
      const next: WallpaperConfig = { ...latest, bg: data.url, bgScale: 1, bgX: 50, bgY: 50 };
      setBgVersion(Date.now());
      setConfig(next);
      const saved = await saveConfig(next, ref);
      setBgNote(saved ? "Photo uploaded and saved to cloud." : "Photo uploaded. Press Save to cloud so the wallpaper link uses it.");
    } catch {
      setBgNote("Upload failed. Check your connection and try again.");
    } finally {
      setBgBusy(false);
    }
  };

  const toggleSnap = () => {
    const next = !snap;
    setSnap(next);
    if (!next) return;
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
  };

  const useMyZone = () => update({ tz: nearestTz(-new Date().getTimezoneOffset()) });

  const previewWidth = previewHeight * (config.width / config.height);
  const scale = previewWidth / config.width;
  const canShare = isBirthday(config.birthday);
  const demo = DEMO_BACKGROUNDS.find((d) => d.src === config.bg);
  const previewBg = isBlobUrl(config.bg) ? (bgVersion ? `${config.bg}?v=${bgVersion}` : config.bg) : "";
  const isLayerTab = mobileTab === "bg" || mobileTab === "filter" || mobileTab === "text";
  const previewTucked = mobileTab === "share" && !showSharePreview;
  const inIsland = islandWidgets(config.widgets).map((w) => widgetLabel(w.id));
  const quoteInIsland = islandHasQuote(config.widgets);

  const configJson = JSON.stringify(config);
  const status: { text: string; tone: "ok" | "warn" | "idle" } = cloudBusy
    ? { text: "Saving…", tone: "idle" }
    : cloudSnapshot && cloudSnapshot.json === configJson
      ? { text: `Saved to cloud · ${clockTime(cloudSnapshot.at)}`, tone: "ok" }
      : cloudSnapshot
        ? { text: "Changes not in the cloud yet", tone: "warn" }
        : cloud
          ? { text: "Cloud layout linked", tone: "ok" }
          : { text: "Saved on this device", tone: "idle" };
  const statusDot = status.tone === "ok" ? "bg-green-400" : status.tone === "warn" ? "bg-amber-400" : "bg-neutral-600";

  // ---------- sections ----------

  const importBanner = pending ? (
    <div className="rounded-2xl border border-orange-500/50 bg-orange-500/10 p-4">
      <p className="text-sm font-semibold text-neutral-100">This link has a layout. Load it?</p>
      <p className="mt-0.5 text-xs text-neutral-400">Replaces your saved one.</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={loadPending} className={buttonClass("primary", "px-3 py-1.5 text-xs")}>
          Load layout
        </button>
        <button type="button" onClick={() => setPending(null)} className={buttonClass("secondary", "px-3 py-1.5 text-xs")}>
          Ignore
        </button>
      </div>
    </div>
  ) : null;

  const youCard = (
    <Card title="Your calendar">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block min-w-0">
            <Label>Birthday</Label>
            <input
              type="date"
              max={today}
              value={config.birthday}
              onChange={(e) => update({ birthday: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block min-w-0">
            <Label>Life expectancy</Label>
            <div className="relative">
              <input
                type="number"
                min={1}
                max={120}
                value={config.life}
                onChange={(e) => update({ life: num(e.target.value, config.life) })}
                className={`${inputClass} pr-14`}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-neutral-500">years</span>
            </div>
          </label>
        </div>
        <label className="block">
          <Label>Screen</Label>
          <select
            value={`${config.width}x${config.height}`}
            onChange={(e) => {
              const preset = SCREEN_PRESETS.find((p) => `${p.width}x${p.height}` === e.target.value);
              if (preset) update({ width: preset.width, height: preset.height });
            }}
            className={inputClass}
          >
            {SCREEN_PRESETS.map((preset) => (
              <option key={preset.name} value={`${preset.width}x${preset.height}`}>
                {preset.name} · {preset.width} × {preset.height}
              </option>
            ))}
          </select>
        </label>
        <div>
          <Label>Timezone</Label>
          <div className="flex gap-2">
            <select
              aria-label="Timezone"
              value={config.tz}
              onChange={(e) => update({ tz: Number(e.target.value) })}
              className={`${inputClass} min-w-0 flex-1`}
            >
              {tzOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {formatTz(tz)}
                </option>
              ))}
            </select>
            <button type="button" onClick={useMyZone} className={buttonClass("secondary", "shrink-0 text-xs")}>
              Use my zone
            </button>
          </div>
          <Hint className="mt-1.5">When the wallpaper rolls over to the next day.</Hint>
        </div>
        <Hint>Saved on this device automatically.</Hint>
      </div>
    </Card>
  );

  const bgPanel = (
    <div className="space-y-4">
      <div>
        <SectionTitle>Background</SectionTitle>
        <Hint className="mt-1">Pick a demo gradient or upload one photo. Drag on the phone to pan.</Hint>
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {DEMO_BACKGROUNDS.map((item) => {
          const active = config.bg === item.src;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => update({ bg: item.src, bgScale: 1, bgX: 50, bgY: 50 })}
              className="group text-center"
            >
              <span
                className={`block aspect-[2/3] w-full rounded-xl border-2 ${active ? "border-orange-500" : "border-neutral-800 group-hover:border-neutral-600"}`}
                style={{ backgroundImage: `linear-gradient(180deg, ${item.from}, ${item.to})` }}
              />
              <span className={`mt-1.5 block text-xs ${active ? "text-neutral-100" : "text-neutral-400"}`}>{item.label}</span>
            </button>
          );
        })}
      </div>
      <label
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-700 bg-neutral-950 px-3 py-3 text-center ${
          bgBusy ? "cursor-wait opacity-60" : "cursor-pointer hover:border-orange-500"
        }`}
      >
        <span className="text-sm font-medium text-neutral-100">{bgBusy ? "Uploading…" : "⇪  Upload photo"}</span>
        <span className="mt-0.5 text-[11px] text-neutral-500">JPEG under 4 MB · needs the upload key</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          disabled={bgBusy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void onUpload(file);
          }}
        />
      </label>
      <Slider
        label="Size"
        display={`${Math.round(config.bgScale * 100)}%`}
        min={1}
        max={2.4}
        step={0.05}
        value={config.bgScale}
        onChange={(bgScale) => update({ bgScale })}
      />
      <Hint>Saves to cloud first if you have not yet.</Hint>
      {bgNote ? <Note>{bgNote}</Note> : null}
    </div>
  );

  const filterPanel = (
    <div className="space-y-4">
      <div>
        <SectionTitle
          right={
            <Switch
              label="Show glass"
              checked={config.glass.on}
              onChange={(on) => update({ glass: { ...config.glass, on } })}
            />
          }
        >
          Glass
        </SectionTitle>
        <Hint className="mt-1">Drag the rectangle on the phone. Corners resize. Place it under the calendars.</Hint>
      </div>
      <Slider
        label="Corner curve"
        display={String(Math.round(config.glass.radius))}
        min={0}
        max={100}
        value={config.glass.radius}
        onChange={(radius) => update({ glass: { ...config.glass, radius } })}
      />
      <Slider
        label="Opacity"
        display={`${Math.round(config.glass.opacity * 100)}%`}
        min={0.05}
        max={0.85}
        step={0.01}
        value={config.glass.opacity}
        onChange={(opacity) => update({ glass: { ...config.glass, opacity } })}
      />
      <Slider
        label="Noise"
        display={`${Math.round(config.glass.noise * 100)}%`}
        min={0}
        max={1}
        step={0.01}
        value={config.glass.noise}
        onChange={(noise) => update({ glass: { ...config.glass, noise } })}
      />
    </div>
  );

  const islandCard = (
    <div className="rounded-xl border border-orange-500/60 bg-neutral-950/60 p-3.5">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-neutral-100">Island bar</span>
        <span className="rounded-md bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">NEW</span>
        <span className="flex-1" />
        <Switch label="Show the island bar" checked={config.island.on} onChange={(on) => updateIsland({ on })} />
      </div>
      <Hint className="mt-1.5">
        {inIsland.length || quoteInIsland
          ? `In the bar: ${[...inIsland, ...(quoteInIsland ? ["Quote (as a pill)"] : [])].join(" · ")}`
          : "Empty. Set a piece's design to Island to add it."}
      </Hint>
      <div className="mt-3 space-y-3">
        <div>
          <Label>Edge</Label>
          <Segmented
            label="Island bar edge"
            value={config.island.edge}
            onChange={(edge) => updateIsland({ edge })}
            options={[
              { value: "right", label: "Right" },
              { value: "left", label: "Left" },
              { value: "top", label: "Top" },
              { value: "bottom", label: "Bottom" },
            ]}
          />
        </div>
        <div>
          <Label>Label</Label>
          <Segmented
            label="Island bar label"
            value={config.island.label}
            onChange={(label) => updateIsland({ label })}
            options={[
              { value: "pct", label: "%" },
              { value: "days", label: "Days left" },
              { value: "icon", label: "Icon only" },
            ]}
          />
        </div>
        <div>
          <Label>Style</Label>
          <Segmented
            label="Island bar style"
            value={config.island.style}
            onChange={(style) => updateIsland({ style })}
            options={[
              { value: "black", label: "Black" },
              { value: "glass", label: "Glass" },
              { value: "light", label: "Light" },
            ]}
          />
        </div>
        {config.island.style === "glass" ? (
          <Slider
            label="Noise"
            display={`${Math.round(config.island.noise * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={config.island.noise}
            onChange={(noise) => updateIsland({ noise })}
          />
        ) : null}
        <Hint>Drag the bar along its edge on the phone. It is part of the wallpaper picture, so nothing on it is tappable on your iPhone.</Hint>
      </div>
    </div>
  );

  const textPanel = (
    <div className="space-y-4">
      <div>
        <SectionTitle>Pieces</SectionTitle>
        <Hint className="mt-1">Toggle a piece, pick its design, then drag it on the phone.</Hint>
      </div>
      {islandCard}
      {WIDGET_CATEGORIES.map((category) => (
        <fieldset key={category.id} className="space-y-2">
          <legend className="mb-2 text-[10.5px] font-semibold tracking-[0.12em] text-neutral-500 uppercase">{category.label}</legend>
          {category.items.map((item) => {
            const placed = config.widgets.find((w) => w.id === item.id);
            const on = Boolean(placed);
            return (
              <div key={item.id} className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5">
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <span className={`text-sm font-medium ${on ? "text-neutral-100" : "text-neutral-500"}`}>{item.label}</span>
                  <Switch label={`Show ${item.label}`} checked={on} onChange={(next) => toggleWidget(item.id, next)} />
                </div>
                <Segmented
                  label={`${item.label} design`}
                  size="sm"
                  value={placed?.variant ?? null}
                  onChange={(variant) => choosePiece(item.id, variant)}
                  options={item.variants.map((v) => ({ value: v.id, label: v.id === ISLAND_VARIANT ? "◉ Island" : v.label }))}
                />
                {placed?.variant === ISLAND_VARIANT && item.id === "quote" && (config.island.edge === "left" || config.island.edge === "right") ? (
                  <Hint className="mt-1.5 px-1">A side bar is too narrow for the quote, so it shows as a pill under the clock.</Hint>
                ) : null}
              </div>
            );
          })}
        </fieldset>
      ))}
    </div>
  );

  const layerPanel = layer === "bg" ? bgPanel : layer === "filter" ? filterPanel : textPanel;

  const cloudCard = (
    <Card
      title="Cloud"
      right={
        <span className="flex items-center gap-1.5 text-[11px] text-neutral-500">
          <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
          {status.text}
        </span>
      }
    >
      <div className="space-y-3">
        <label className="block">
          <Label>Upload key</Label>
          <input
            type="password"
            autoComplete="off"
            value={uploadKey}
            onChange={(e) => setUploadKey(e.target.value)}
            className={inputClass}
          />
          <Hint className="mt-1.5">Ask the person who hosts this for the key. Needed to save to cloud or upload a photo.</Hint>
        </label>
        <button type="button" disabled={!canShare || cloudBusy} onClick={saveToCloud} className={buttonClass("primary", "w-full")}>
          {cloudBusy ? "Saving…" : "Save to cloud"}
        </button>
        {!canShare ? <Hint>Set your birthday to save.</Hint> : null}
        {cloudNote ? <Note>{cloudNote}</Note> : null}
        {cloud ? (
          <button
            type="button"
            onClick={forgetCloud}
            className="block w-full text-center text-xs text-neutral-500 underline-offset-2 hover:text-neutral-300 hover:underline"
          >
            Forget cloud layout on this device
          </button>
        ) : null}
      </div>
    </Card>
  );

  const toolbar =
    layer === "text" ? (
      <div className="flex w-full max-w-[560px] items-center gap-1 overflow-x-auto rounded-2xl border border-neutral-800 bg-neutral-900/90 p-1.5">
        <span className="hidden px-1.5 text-xs font-medium text-neutral-400 sm:block">Align</span>
        {ALIGN_BUTTONS.map((b, i) => (
          <button
            key={b.mode}
            type="button"
            title={b.label}
            aria-label={b.label}
            onClick={() => alignSelection(b.mode)}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-800 text-sm text-neutral-100 hover:border-orange-500 ${i === 3 ? "ml-1.5" : ""}`}
          >
            {b.glyph}
          </button>
        ))}
        <span className="mx-1 h-6 w-px shrink-0 bg-neutral-700" />
        <button
          type="button"
          onClick={toggleSnap}
          aria-pressed={snap}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
            snap ? "border-orange-500 bg-orange-500/15 text-orange-300" : "border-neutral-700 text-neutral-300"
          }`}
        >
          Snap {snap ? "✓" : ""}
        </button>
        <button
          type="button"
          onClick={() => setMulti((m) => !m)}
          aria-pressed={multi}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold lg:hidden ${
            multi ? "border-orange-500 bg-orange-500/15 text-orange-300" : "border-neutral-700 text-neutral-300"
          }`}
        >
          Multi {multi ? "✓" : ""}
        </button>
        {selectedIds.length ? (
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="ml-auto shrink-0 rounded-full bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-300"
          >
            {selectedIds.length} selected ✕
          </button>
        ) : null}
      </div>
    ) : (
      <div className="hidden rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-2.5 text-xs text-neutral-300 lg:block">
        {layer === "filter" ? "◧  Filter layer · drag to move, corners resize" : "▨  BG layer · drag on the phone to pan"}
      </div>
    );

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="sticky top-0 z-40 h-16 border-b border-neutral-800 bg-neutral-950/90 backdrop-blur">
        <div className="mx-auto flex h-full max-w-[1440px] items-center gap-3 px-4 lg:px-6">
          <Logo />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] leading-tight font-semibold">Life Calendar</p>
            <p className="hidden text-xs text-neutral-400 lg:block">Wallpaper editor</p>
            <p className="flex items-center gap-1.5 truncate text-xs text-neutral-400 lg:hidden">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot}`} />
              {status.text}
            </p>
          </div>
          <span className="hidden items-center gap-2 text-xs text-neutral-400 lg:flex">
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            {status.text}
          </span>
          <button type="button" disabled={!canShare || cloudBusy} onClick={saveToCloud} className={buttonClass("primary", "px-4")}>
            {cloudBusy ? (
              "Saving…"
            ) : (
              <>
                <span className="lg:hidden">Save</span>
                <span className="hidden lg:inline">Save to cloud</span>
              </>
            )}
          </button>
          {canLogout ? (
            <>
              <form method="post" action="/api/logout" className="hidden lg:block">
                <button type="submit" className={buttonClass("secondary")}>
                  Log out
                </button>
              </form>
              <details className="relative lg:hidden">
                <summary
                  aria-label="More"
                  className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl border border-neutral-700 bg-neutral-900 text-lg leading-none"
                >
                  ⋯
                </summary>
                <div className="absolute right-0 mt-2 w-40 rounded-xl border border-neutral-800 bg-neutral-900 p-1 shadow-2xl">
                  <form method="post" action="/api/logout">
                    <button type="submit" className="w-full rounded-lg px-3 py-2 text-left text-sm text-neutral-200 hover:bg-neutral-800">
                      Log out
                    </button>
                  </form>
                </div>
              </details>
            </>
          ) : null}
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] lg:grid lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-6 lg:px-6 lg:py-6 xl:grid-cols-[360px_minmax(0,1fr)_320px]">
        {/* Preview: pinned under the header on the phone, centre column on desktop. */}
        <section
          className={`z-30 flex flex-col items-center gap-3 border-b border-neutral-800 bg-neutral-950 px-4 py-3 lg:sticky lg:top-[88px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start lg:border-0 lg:bg-transparent lg:p-0 ${
            previewTucked ? "" : "sticky top-16"
          }`}
        >
          {previewTucked ? (
            <button
              type="button"
              onClick={() => setShowSharePreview(true)}
              className="flex w-full items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-left lg:hidden"
            >
              <span
                className="h-10 w-5 shrink-0 rounded"
                style={{ backgroundImage: demo ? `linear-gradient(180deg, ${demo.from}, ${demo.to})` : "linear-gradient(180deg,#333,#111)" }}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Preview tucked away while sharing</span>
                <span className="block text-xs text-neutral-400">Tap to show the phone</span>
              </span>
              <span className="text-neutral-500">⌄</span>
            </button>
          ) : null}

          <div className={`order-last w-full justify-center lg:order-first ${previewTucked ? "hidden lg:flex" : "flex"}`}>{toolbar}</div>

          <div className={previewTucked ? "hidden lg:block" : "block"}>
            <div
              className="relative overflow-hidden rounded-[2rem] border-8 border-neutral-800 bg-neutral-950 shadow-2xl"
              // The 8px border sits outside the screen, so the whole wallpaper shows (border-box would crop 16px).
              style={{ width: previewWidth + 16, height: previewHeight + 16 }}
            >
              <div
                ref={phoneRef}
                className="absolute top-0 left-0 origin-top-left"
                style={{
                  width: config.width,
                  height: config.height,
                  transform: `scale(${scale})`,
                  cursor: layer === "bg" ? "grab" : "default",
                  fontFamily: "WallpaperSans, sans-serif",
                  fontSynthesis: "none",
                }}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                <div className="absolute inset-0 touch-none overflow-hidden" onPointerDown={onBgPointerDown}>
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

                {config.glass.on ? (
                  <div
                    className={`absolute touch-none overflow-hidden ${layer === "filter" ? "cursor-grab" : "pointer-events-none"}`}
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
                            className="absolute h-14 w-14 touch-none rounded-full bg-orange-400"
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
                ) : null}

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

                {config.widgets
                  .filter((widget) => widget.variant !== ISLAND_VARIANT)
                  .map((widget) => (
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
                    >
                      <div className="pointer-events-none absolute right-0 bottom-full left-0 mb-4 w-max rounded-md bg-black/75 px-3 py-1 text-[48px] leading-none font-medium text-orange-300">
                        {widgetLabel(widget.id)}
                      </div>
                      <WidgetBody id={widget.id} variant={widget.variant} stats={stats} />
                    </div>
                  ))}

                <div className="pointer-events-none absolute inset-0" style={{ zIndex: 60 }}>
                  <IslandLayer
                    config={config}
                    stats={stats}
                    mode="preview"
                    interactive={{ onPointerDown: onIslandPointerDown, active: layer === "text", selected: islandSelected && layer === "text" }}
                  />
                </div>
              </div>
            </div>
          </div>

          {!previewTucked && mobileTab === "share" ? (
            <button type="button" onClick={() => setShowSharePreview(false)} className="text-xs text-neutral-500 lg:hidden">
              Hide preview
            </button>
          ) : null}
          <p className="hidden text-center text-xs text-neutral-500 lg:block">
            {layer === "text"
              ? "Drag pieces on the phone · Shift-click to select several"
              : "Live preview · matches the wallpaper PNG"}
          </p>
        </section>

        {/* Left column on desktop; on the phone, the sheet with the You / BG / Filter / Text tabs. */}
        <div className="space-y-4 rounded-t-3xl border-t border-neutral-800 bg-neutral-900/40 px-4 pt-2 pb-4 lg:col-start-1 lg:row-start-1 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
          <div className="lg:hidden">
            <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-neutral-700" />
            <div role="tablist" aria-label="Settings sections" className="grid grid-cols-5 gap-1">
              {MOBILE_TABS.map((tab) => {
                const active = mobileTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => chooseTab(tab.value)}
                    className={`rounded-xl border py-2 text-sm ${
                      active ? "border-orange-500 bg-orange-500/15 font-semibold text-orange-300" : "border-transparent font-medium text-neutral-400"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`space-y-4 ${mobileTab === "you" ? "" : "hidden"} lg:block`}>
            {importBanner}
            {importNote ? <Note>{importNote}</Note> : null}
            {youCard}
          </div>

          <div className={`${isLayerTab ? "" : "hidden"} lg:block`}>
            <div className="lg:rounded-2xl lg:border lg:border-neutral-800 lg:bg-neutral-900/70 lg:p-4">
              <div className="mb-4 hidden lg:block">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-[11px] font-semibold tracking-[0.12em] text-neutral-400 uppercase">Layers</h2>
                  <span className="text-[11px] text-neutral-500">front → back</span>
                </div>
                <Segmented
                  label="Layer"
                  size="lg"
                  accent
                  value={layer}
                  onChange={chooseLayer}
                  options={[
                    { value: "text", label: "Aa  Text" },
                    { value: "filter", label: "◧  Filter" },
                    { value: "bg", label: "▨  BG" },
                  ]}
                />
              </div>
              {layerPanel}
            </div>
          </div>
        </div>

        {/* Right column on wide screens, under the left column on laptops, the Share tab on the phone. */}
        <div
          className={`space-y-4 px-4 pb-16 lg:col-start-1 lg:row-start-2 lg:p-0 xl:col-start-3 xl:row-span-2 xl:row-start-1 ${
            mobileTab === "share" ? "" : "hidden"
          } lg:block`}
        >
          {cloudCard}
          <LinksPanel origin={origin} config={config} cloud={cloud} canShare={canShare} apiKey={apiKey} />
        </div>
      </div>
    </div>
  );
}
