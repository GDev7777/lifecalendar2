"use client";

import { useState, type ReactNode } from "react";
import {
  EMPTY_GOAL,
  ISLAND_ITEM_IDS,
  goalIndex,
  type Goal,
  type QuoteStyle,
  type RingKind,
  type RingSettings,
  type Tri,
  MAX_AUTHOR_CHARS,
  MAX_COUNTDOWN_LABEL,
  MAX_QUOTE_CHARS,
  MAX_QUOTES,
  MAX_TEXT_CHARS,
  SCREEN_PRESETS,
  WIDGET_CATALOG,
  formatTz,
  hexOrEmpty,
  num,
  type IslandBar,
  type LockWidgetRow,
  type PieceAlign,
  type PlacedWidget,
  type WallpaperConfig,
  type WidgetId,
} from "@/lib/config";
import { pieceData, textShadowFor } from "@/lib/compose";
import { buildPrompt } from "@/lib/guide";
import { parseInstruction, toInstruction, type ImportResult } from "@/lib/instruction";
import { TEMPLATE_IDS, TEMPLATE_LABELS, type TemplateId } from "@/lib/templates";
import { CLASSIC_RING_COLORS, goalState, goalText, LEFT_COLORS } from "@/lib/rings";
import { resolvePalette, THEME_LIST, THEMES, themeGradient, withAlpha, type ThemeDef } from "@/lib/themes";
import type { LifeStats } from "@/lib/time";
import { WidgetBody } from "@/lib/widgets";
import { Badge, buttonClass, Caps, Chip, Hint, inputClass, Label, Note, SectionTitle, Segmented, Slider, Switch } from "./ui";

export type Tab = "themes" | "pieces" | "backdrop" | "glass" | "quotes" | "you";
export type ScreenAlign = "left" | "center" | "right" | "top" | "middle" | "bottom";

/** Everything the panels need from the editor. */
export type EditorApi = {
  config: WallpaperConfig;
  stats: LifeStats;
  set: (fn: (prev: WallpaperConfig) => WallpaperConfig) => void;
  update: (patch: Partial<WallpaperConfig>) => void;
  updateIsland: (patch: Partial<IslandBar>) => void;
  selectedIds: WidgetId[];
  select: (ids: WidgetId[]) => void;
  goto: (tab: Tab) => void;
  togglePiece: (id: WidgetId, on: boolean, variant?: string) => void;
  patchPiece: (id: WidgetId, patch: Partial<PlacedWidget>) => void;
  reorder: (id: WidgetId, dir: 1 | -1) => void;
  alignToScreen: (mode: ScreenAlign) => void;
  applyTemplate: (id: TemplateId) => void;
  resetLayout: () => void;
  onUpload: (file: File | undefined) => void;
  bgBusy: boolean;
  bgNote: string;
  photoSrc: string;
  photoPalette: string[];
  guidesOn: boolean;
  setGuidesOn: (on: boolean) => void;
  overlayOn: boolean;
  setOverlayOn: (on: boolean) => void;
  gridOn: boolean;
  toggleGrid: () => void;
  today: string;
  tzOptions: number[];
  useMyZone: () => void;
};

const NEW_PIECES: WidgetId[] = ["today", "countdown", "goal2", "goal3", "text"];

export function pieceLabel(id: WidgetId): string {
  return WIDGET_CATALOG.find((item) => item.id === id)?.label ?? id;
}

function themeBackdropCss(theme: ThemeDef): string {
  const blobs = (theme.blobs ?? []).map((b) => `radial-gradient(circle at ${b.x}% ${b.y}%, ${withAlpha(b.color, 0.6)} 0%, transparent ${b.r}%)`);
  return [...blobs, themeGradient(theme)].join(", ");
}

/** A piece drawn small, for pickers. It is the real component, at a small unit. */
function PieceThumb({ api, id, variant, u = 0.22 }: { api: EditorApi; id: WidgetId; variant: string; u?: number }) {
  const { config, stats } = api;
  const theme = THEMES[config.theme];
  return (
    <div
      className="flex h-16 w-full items-center justify-center overflow-hidden rounded-xl"
      style={{ backgroundImage: config.theme === "photo" ? "linear-gradient(180deg,#3f4a5a,#1c1f26)" : themeBackdropCss(theme), fontFamily: "WallpaperSans, sans-serif" }}
    >
      <WidgetBody id={id} variant={variant} stats={stats} p={resolvePalette(config)} u={u} align="center" shadow={textShadowFor({ ...config, width: 393 * u })} data={pieceData(config, stats)} />
    </div>
  );
}

function Swatches({ value, options, onChange, themeLabel }: { value: string; options: string[]; onChange: (hex: string) => void; themeLabel?: string }) {
  const unique = [...new Set(options.map((c) => c.toLowerCase()))];
  const ring = (active: boolean) => (active ? "ring-2 ring-blue-500 ring-offset-2" : "");
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {themeLabel ? (
        <button
          type="button"
          title={themeLabel}
          aria-label={themeLabel}
          aria-pressed={value === ""}
          onClick={() => onChange("")}
          className={`flex h-7 w-7 items-center justify-center rounded-full border border-zinc-300 bg-white text-[10px] font-semibold text-zinc-500 ${ring(value === "")}`}
        >
          A
        </button>
      ) : null}
      {unique.map((hex) => (
        <button
          key={hex}
          type="button"
          title={hex}
          aria-label={`Colour ${hex}`}
          aria-pressed={value === hex}
          onClick={() => onChange(hex)}
          className={`h-7 w-7 rounded-full border border-zinc-300 ${ring(value === hex)}`}
          style={{ backgroundColor: hex }}
        />
      ))}
      <label title="Custom colour" className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-dashed border-zinc-400 text-sm text-zinc-500">
        +
        <input type="color" value={value || "#ffffff"} onChange={(e) => onChange(hexOrEmpty(e.target.value))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

const ACCENTS = ["#ff8a3d", "#5eead4", "#f472b6", "#a3e635", "#fde68a", "#93c5fd", "#ffffff"];

// ---------------------------------------------------------------- Themes

export function ThemesPanel({ api }: { api: EditorApi }) {
  const { config, update } = api;
  return (
    <div className="space-y-5">
      <div>
        <SectionTitle>Themes</SectionTitle>
        <Hint className="mt-1">A theme sets the backdrop, the text colour and the accent together.</Hint>
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {THEME_LIST.map((theme) => {
          const active = config.theme === theme.id;
          const isPhoto = theme.id === "photo";
          return (
            <button key={theme.id} type="button" aria-pressed={active} onClick={() => (isPhoto && !api.photoSrc ? api.goto("backdrop") : update({ theme: theme.id }))} className="text-center">
              <span
                className={`relative block aspect-[9/19] w-full overflow-hidden rounded-xl border-2 ${active ? "border-blue-500" : "border-zinc-200"}`}
                style={isPhoto && api.photoSrc ? { backgroundImage: `url(${api.photoSrc})`, backgroundSize: "cover", backgroundPosition: "center" } : { backgroundImage: themeBackdropCss(theme) }}
              >
                {isPhoto && !api.photoSrc ? <span className="absolute inset-0 flex items-center justify-center text-lg text-white/70">⇪</span> : null}
                <span className="absolute inset-x-0 top-[44%] block text-center text-[9px] leading-none" style={{ color: theme.text, fontFamily: "WallpaperSans, sans-serif" }}>
                  18,926
                </span>
                <span className="absolute top-[58%] left-1/4 block h-[3px] w-1/2 rounded-full" style={{ backgroundColor: theme.accent }} />
              </span>
              <span className={`mt-1.5 block text-[11px] ${active ? "font-semibold text-zinc-900" : "text-zinc-500"}`}>{theme.label}</span>
            </button>
          );
        })}
      </div>
      <div>
        <Label>Accent</Label>
        <Swatches value={config.accent} options={[...api.photoPalette, ...ACCENTS]} onChange={(accent) => update({ accent })} themeLabel="The theme's own accent" />
        {api.photoPalette.length ? <Hint className="mt-1.5">The first colours are picked from your photo.</Hint> : null}
      </div>
      <label className="flex items-center justify-between gap-3 text-sm text-zinc-700">
        Soft shadow behind text
        <Switch label="Soft shadow behind text" checked={config.textShadow} onChange={(textShadow) => update({ textShadow })} />
      </label>
      {config.theme === "photo" ? (
        <Slider label="Dim the photo" display={`${Math.round(config.photoDim * 100)}%`} min={0} max={0.7} step={0.01} value={config.photoDim} onChange={(photoDim) => update({ photoDim })} />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- Pieces

export function IslandCard({ api }: { api: EditorApi }) {
  const { island } = api.config;
  const toggleItem = (id: (typeof ISLAND_ITEM_IDS)[number]) =>
    api.updateIsland({ items: island.items.includes(id) ? island.items.filter((x) => x !== id) : ISLAND_ITEM_IDS.filter((x) => x === id || island.items.includes(x)) });
  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-zinc-900">Island bar</span>
        <Switch label="Show the island bar" checked={island.on} onChange={(on) => api.updateIsland({ on })} />
      </div>
      <div>
        <Label>In the bar</Label>
        <div className="flex flex-wrap gap-1.5">
          {ISLAND_ITEM_IDS.map((id) => (
            <Chip key={id} on={island.items.includes(id)} onClick={() => toggleItem(id)}>
              {pieceLabel(id)}
            </Chip>
          ))}
          <Chip on={island.quote} onClick={() => api.updateIsland({ quote: !island.quote })}>
            Quote pill
          </Chip>
        </div>
      </div>
      <div>
        <Label>Edge</Label>
        <Segmented
          label="Island bar edge"
          value={island.edge}
          onChange={(edge) => api.updateIsland({ edge })}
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
          value={island.label}
          onChange={(label) => api.updateIsland({ label })}
          options={[
            { value: "auto", label: "Auto" },
            { value: "pct", label: "%" },
            { value: "days", label: "Days" },
            { value: "icon", label: "None" },
          ]}
        />
        <Hint className="mt-1.5">Auto: percent for life, days for the year, week and goals.</Hint>
      </div>
      <RingFields api={api} icon />
      <div>
        <Label>Style</Label>
        <Segmented
          label="Island bar style"
          value={island.style}
          onChange={(style) => api.updateIsland({ style })}
          options={[
            { value: "black", label: "Black" },
            { value: "glass", label: "Glass" },
            { value: "light", label: "Light" },
          ]}
        />
      </div>
      {island.style === "glass" ? <Slider label="Noise" display={`${Math.round(island.noise * 100)}%`} min={0} max={1} step={0.01} value={island.noise} onChange={(noise) => api.updateIsland({ noise })} /> : null}
      <Hint>Drag the bar along its edge on the phone.</Hint>
    </div>
  );
}

const RING_KINDS: { kind: RingKind; label: string }[] = [
  { kind: "life", label: "Life" },
  { kind: "year", label: "Year" },
  { kind: "week", label: "Week" },
  { kind: "goal", label: "Goals" },
];
const RING_SWATCHES = [...Object.values(LEFT_COLORS), ...Object.values(CLASSIC_RING_COLORS), "#5aa2ff", "#c084fc", "#ffffff"];

/** How every ring is drawn: what the arc shows, its colour, and (for the island bar) picture or number. */
export function RingFields({ api, icon = false }: { api: EditorApi; icon?: boolean }) {
  const { rings } = api.config;
  const set = (patch: Partial<RingSettings>) => api.update({ rings: { ...rings, ...patch } });
  return (
    <div className="space-y-3">
      <div>
        <Label>Rings show</Label>
        <Segmented
          label="Rings show"
          value={rings.show}
          onChange={(show) => set({ show })}
          options={[
            { value: "left", label: "Time left" },
            { value: "used", label: "Time used" },
          ]}
        />
      </div>
      <div>
        <Label>Ring colour</Label>
        <Segmented
          label="Ring colour"
          value={rings.color}
          onChange={(color) => set({ color })}
          options={[
            { value: "auto", label: "By time left" },
            { value: "accent", label: "Accent" },
            { value: "custom", label: "My colours" },
          ]}
        />
        {rings.color === "auto" ? (
          <div className="mt-2 grid grid-cols-4 gap-1.5 text-[10px] text-zinc-500">
            {[
              ["over 50%", LEFT_COLORS.plenty],
              ["25 to 50%", LEFT_COLORS.half],
              ["10 to 25%", LEFT_COLORS.low],
              ["under 10%", LEFT_COLORS.last],
            ].map(([label, color]) => (
              <span key={label} className="block">
                <span className="mb-1 block h-1.5 rounded-full" style={{ backgroundColor: color }} />
                {label}
              </span>
            ))}
          </div>
        ) : null}
        {rings.color === "custom" ? (
          <div className="mt-2.5 space-y-2.5">
            {RING_KINDS.map(({ kind, label }) => (
              <div key={kind}>
                <span className="mb-1 block text-[11px] text-zinc-500">{label}</span>
                <Swatches value={rings.colors[kind] || CLASSIC_RING_COLORS[kind]} options={[CLASSIC_RING_COLORS[kind], ...RING_SWATCHES, ...api.photoPalette]} onChange={(hex) => set({ colors: { ...rings.colors, [kind]: hex } })} />
              </div>
            ))}
          </div>
        ) : null}
      </div>
      {icon ? (
        <div>
          <Label>Inside the rings</Label>
          <Segmented
            label="Inside the rings"
            value={rings.icon}
            onChange={(next) => set({ icon: next })}
            options={[
              { value: "glyph", label: "Picture" },
              { value: "number", label: "Number" },
            ]}
          />
        </div>
      ) : null}
    </div>
  );
}

const TRI_OPTIONS: { value: Tri; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "on", label: "Show" },
  { value: "off", label: "Hide" },
];

/** Text styling of the quote piece. */
function QuoteStyleFields({ api }: { api: EditorApi }) {
  const st = api.config.quoteStyle;
  const set = (patch: Partial<QuoteStyle>) => api.update({ quoteStyle: { ...st, ...patch } });
  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5">
      <span className="text-sm font-semibold text-zinc-900">Text style</span>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Weight</Label>
          <Segmented
            label="Quote weight"
            value={st.weight}
            onChange={(weight) => set({ weight })}
            options={[
              { value: "regular", label: "Regular" },
              { value: "bold", label: "Bold" },
            ]}
          />
        </div>
        <div>
          <Label>Letters</Label>
          <Segmented
            label="Quote letters"
            value={st.upper ? "upper" : "typed"}
            onChange={(v) => set({ upper: v === "upper" })}
            options={[
              { value: "typed", label: "As typed" },
              { value: "upper", label: "CAPS" },
            ]}
          />
        </div>
      </div>
      <Slider label="Line width" display={String(st.width)} min={160} max={360} step={5} value={st.width} onChange={(width) => set({ width })} />
      <Slider label="Line spacing" display={st.line.toFixed(2)} min={1} max={2} step={0.05} value={st.line} onChange={(line) => set({ line })} />
      <Slider label="Letter spacing" display={st.spacing > 0 ? `+${st.spacing}` : String(st.spacing)} min={-1} max={8} step={0.5} value={st.spacing} onChange={(spacing) => set({ spacing })} />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Author</Label>
          <Segmented label="Author name" value={st.author} onChange={(author) => set({ author })} options={TRI_OPTIONS} />
        </div>
        <div>
          <Label>Quote mark</Label>
          <Segmented label="Quote mark" value={st.mark} onChange={(mark) => set({ mark })} options={TRI_OPTIONS} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-zinc-700">Colour *starred* words</span>
        <Switch label="Colour starred words" checked={st.emphasis} onChange={(emphasis) => set({ emphasis })} />
      </div>
      <Hint>Type stars around words, like *hard thing*, to give them the accent colour. Left, centre or right comes from Anchor below.</Hint>
    </div>
  );
}

/** Name, dates and counting of one goal. */
function GoalFields({ api, index }: { api: EditorApi; index: number }) {
  const { config } = api;
  const goal = config.goals[index] ?? EMPTY_GOAL;
  const set = (patch: Partial<Goal>) => api.update({ goals: config.goals.map((g, i) => (i === index ? { ...g, ...patch } : g)) });
  const state = goalState(goal, api.stats.today);
  const text = goalText(goal, state);
  const badOrder = Boolean(goal.start && goal.date && goal.start >= goal.date);
  const summary =
    state.phase === "unset"
      ? "Set an end date to start counting."
      : state.phase === "hidden"
        ? "This goal ended more than a week ago, so the piece is hidden. Set new dates to show it again."
        : state.phase === "running" && state.total !== null
          ? `${state.total} days in total  ·  ${text.progress.toLowerCase()}  ·  ${text.line}`
          : text.line;
  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5">
      <span className="text-sm font-semibold text-zinc-900">{`Goal ${index + 1}`}</span>
      <Field label="Name">
        <input type="text" maxLength={MAX_COUNTDOWN_LABEL} placeholder="IELTS exam" value={goal.label} onChange={(e) => set({ label: e.target.value })} className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Start date (optional)">
          <input type="date" value={goal.start} max={goal.date || undefined} onChange={(e) => set({ start: e.target.value })} className={inputClass} />
        </Field>
        <Field label="End date">
          <input type="date" value={goal.date} onChange={(e) => set({ date: e.target.value })} className={inputClass} />
        </Field>
      </div>
      {badOrder ? <Note>The start date has to be before the end date.</Note> : null}
      <div>
        <Label>Count in</Label>
        <Segmented
          label="Count in"
          value={goal.unit}
          onChange={(unit) => set({ unit })}
          options={[
            { value: "days", label: "Days" },
            { value: "weeks", label: "Weeks + days" },
          ]}
        />
      </div>
      <Field label="Bar and ring colour">
        <Swatches value={goal.color} options={[...RING_SWATCHES, ...api.photoPalette]} onChange={(color) => set({ color })} themeLabel="Follow the ring colour setting" />
      </Field>
      <p className="rounded-xl bg-white px-3 py-2 text-center text-xs font-medium text-zinc-700">{summary}</p>
      <Hint>With a start date you get a progress bar and “day 41 of 90”. Without one it is a plain countdown.</Hint>
    </div>
  );
}

export function PiecesPanel({ api }: { api: EditorApi }) {
  const { config } = api;
  const placedIds = new Set(config.widgets.map((w) => w.id));
  const ordered = [...config.widgets].sort((a, b) => b.z - a.z);
  const missing = WIDGET_CATALOG.filter((item) => !placedIds.has(item.id));
  return (
    <div className="space-y-5">
      <div>
        <SectionTitle>Pieces</SectionTitle>
        <Hint className="mt-1">Tap a piece on the phone to edit it.</Hint>
      </div>
      <div className="space-y-1.5">
        <Caps>On your wallpaper</Caps>
        {ordered.length ? null : <Hint>Nothing yet. Add a piece below or start from a template.</Hint>}
        {ordered.map((w) => {
          const selected = api.selectedIds.includes(w.id);
          const design = WIDGET_CATALOG.find((i) => i.id === w.id)?.variants.find((v) => v.id === w.variant)?.label ?? w.variant;
          return (
            <div
              key={w.id}
              role="button"
              tabIndex={0}
              onClick={() => api.select([w.id])}
              onKeyDown={(e) => (e.key === "Enter" ? api.select([w.id]) : undefined)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${selected ? "border-blue-500 bg-white" : "border-transparent bg-zinc-100 hover:bg-zinc-200/70"}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-zinc-900">{pieceLabel(w.id)}</span>
                <span className="block text-[11px] text-zinc-500">{design}</span>
              </span>
              <Switch label={`Show ${pieceLabel(w.id)}`} checked onChange={() => api.togglePiece(w.id, false)} />
            </div>
          );
        })}
      </div>
      {missing.length ? (
        <div className="space-y-2">
          <Caps>Add a piece</Caps>
          <div className="grid grid-cols-2 gap-2.5">
            {missing.map((item) => (
              <button key={item.id} type="button" onClick={() => api.togglePiece(item.id, true)} className="group relative text-center">
                <PieceThumb api={api} id={item.id} variant={item.variants[0].id} />
                {NEW_PIECES.includes(item.id) ? (
                  <span className="absolute top-1.5 right-1.5">
                    <Badge>NEW</Badge>
                  </span>
                ) : null}
                <span className="mt-1 block text-[11px] text-zinc-500 group-hover:text-zinc-900">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <IslandCard api={api} />
      <div className="space-y-2">
        <Caps>Start from a template</Caps>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATE_IDS.map((id) => (
            <button key={id} type="button" onClick={() => api.applyTemplate(id)} className={buttonClass("secondary", "px-3 text-xs")}>
              {TEMPLATE_LABELS[id]}
            </button>
          ))}
        </div>
        <Hint>Replaces the pieces and the bar. Undo brings them back.</Hint>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Backdrop, Glass

export function BackdropPanel({ api }: { api: EditorApi }) {
  const { config, update } = api;
  const photo = config.theme === "photo" && Boolean(api.photoSrc);
  return (
    <div className="space-y-5">
      <div>
        <SectionTitle>Backdrop</SectionTitle>
        <Hint className="mt-1">{photo ? "Drag on the phone to move the photo." : "Upload a photo to use it as the wallpaper, or pick a theme."}</Hint>
      </div>
      <label
        className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-3 py-5 text-center ${
          api.bgBusy ? "cursor-wait opacity-60" : "cursor-pointer hover:border-blue-500"
        }`}
      >
        <span className="text-sm font-semibold text-zinc-900">{api.bgBusy ? "Uploading…" : photo ? "⇪  Replace photo" : "⇪  Upload photo"}</span>
        <span className="mt-0.5 text-[11px] text-zinc-500">JPEG, PNG or WebP · needs the upload key (Share)</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          disabled={api.bgBusy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            api.onUpload(file);
          }}
        />
      </label>
      {api.bgNote ? <Note>{api.bgNote}</Note> : null}
      {api.photoSrc && config.theme !== "photo" ? (
        <button type="button" onClick={() => update({ theme: "photo" })} className={buttonClass("secondary", "w-full")}>
          Use my uploaded photo
        </button>
      ) : null}
      {photo ? (
        <>
          <Slider label="Size" display={`${Math.round(config.bgScale * 100)}%`} min={1} max={2.4} step={0.05} value={config.bgScale} onChange={(bgScale) => update({ bgScale })} />
          <Slider label="Dim the photo" display={`${Math.round(config.photoDim * 100)}%`} min={0} max={0.7} step={0.01} value={config.photoDim} onChange={(photoDim) => update({ photoDim })} />
          <button type="button" onClick={() => update({ bgScale: 1, bgX: 50, bgY: 50 })} className={buttonClass("secondary", "w-full")}>
            Centre the photo
          </button>
        </>
      ) : (
        <button type="button" onClick={() => api.goto("themes")} className={buttonClass("secondary", "w-full")}>
          Choose a theme
        </button>
      )}
    </div>
  );
}

export function GlassPanel({ api }: { api: EditorApi }) {
  const { glass } = api.config;
  const set = (patch: Partial<typeof glass>) => api.update({ glass: { ...glass, ...patch } });
  return (
    <div className="space-y-5">
      <div>
        <SectionTitle right={<Switch label="Show glass" checked={glass.on} onChange={(on) => set({ on })} />}>Glass panel</SectionTitle>
        <Hint className="mt-1">A frosted panel behind your pieces, for busy photos. Drag it on the phone; the corners resize it.</Hint>
      </div>
      <Slider label="Corner curve" display={String(Math.round(glass.radius))} min={0} max={100} value={glass.radius} onChange={(radius) => set({ radius })} />
      <Slider label="Opacity" display={`${Math.round(glass.opacity * 100)}%`} min={0.05} max={0.85} step={0.01} value={glass.opacity} onChange={(opacity) => set({ opacity })} />
      <Slider label="Noise" display={`${Math.round(glass.noise * 100)}%`} min={0} max={1} step={0.01} value={glass.noise} onChange={(noise) => set({ noise })} />
    </div>
  );
}

// ---------------------------------------------------------------- Quotes

export function QuotesPanel({ api }: { api: EditorApi }) {
  const { quotes } = api.config;
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const setQuotes = (patch: Partial<typeof quotes>) => api.update({ quotes: { ...quotes, ...patch } });
  const todayText = pieceData(api.config, api.stats).quote.text;
  const full = quotes.list.length >= MAX_QUOTES;
  const add = () => {
    const clean = text.trim();
    if (!clean || full) return;
    setQuotes({ list: [...quotes.list, { text: clean, author: author.trim() }], source: quotes.source === "builtin" ? "mine" : quotes.source });
    setText("");
    setAuthor("");
  };
  const patchAt = (i: number, patch: Partial<(typeof quotes.list)[number]>) => setQuotes({ list: quotes.list.map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  const removeAt = (i: number) => {
    const list = quotes.list.filter((_, j) => j !== i);
    setQuotes({ list, pin: Math.max(0, Math.min(quotes.pin > i ? quotes.pin - 1 : quotes.pin, list.length - 1)) });
    setEditing(null);
  };
  const hasPiece = api.config.widgets.some((w) => w.id === "quote") || api.config.island.quote;

  return (
    <div className="space-y-5">
      <div>
        <SectionTitle>Quotes</SectionTitle>
        <Hint className="mt-1">Write the quotes you want to see. They are saved with your layout.</Hint>
      </div>
      {hasPiece ? null : (
        <button type="button" onClick={() => api.togglePiece("quote", true)} className={buttonClass("secondary", "w-full")}>
          Add the Quote piece to the wallpaper
        </button>
      )}
      <div>
        <Label>Source</Label>
        <Segmented
          label="Quote source"
          value={quotes.source}
          onChange={(source) => setQuotes({ source })}
          options={[
            { value: "builtin", label: "Built-in" },
            { value: "mine", label: "My quotes" },
            { value: "mix", label: "Mix both" },
          ]}
        />
      </div>
      <div>
        <Label>Show</Label>
        <Segmented
          label="Quote rotation"
          value={quotes.show}
          onChange={(show) => setQuotes({ show })}
          options={[
            { value: "daily", label: "New one daily" },
            { value: "shuffle", label: "Shuffle" },
            { value: "pin", label: "Pin one" },
          ]}
        />
      </div>
      <div className="space-y-2">
        <Caps>{`My quotes · ${quotes.list.length} of ${MAX_QUOTES}`}</Caps>
        {quotes.list.length ? null : <Hint>None yet. Add one below.</Hint>}
        {quotes.list.map((q, i) => {
          const isToday = q.text === todayText;
          return (
            <div key={i} className={`rounded-xl border px-3 py-2.5 ${isToday ? "border-blue-500 bg-white" : "border-transparent bg-zinc-100"}`}>
              {editing === i ? (
                <div className="space-y-2">
                  <textarea rows={3} maxLength={MAX_QUOTE_CHARS} value={q.text} onChange={(e) => patchAt(i, { text: e.target.value })} className={`${inputClass} resize-none`} />
                  <div className="flex gap-2">
                    <input type="text" maxLength={MAX_AUTHOR_CHARS} placeholder="Author (optional)" value={q.author} onChange={(e) => patchAt(i, { author: e.target.value })} className={inputClass} />
                    <button type="button" onClick={() => setEditing(null)} className={buttonClass("primary", "shrink-0")}>
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-zinc-900">{q.text}</span>
                    <span className="block text-[11px] text-zinc-500">{q.author ? `— ${q.author}` : "No author"}</span>
                  </span>
                  {isToday ? <span className="shrink-0 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">TODAY</span> : null}
                  {quotes.show === "pin" ? (
                    <button
                      type="button"
                      aria-pressed={quotes.pin === i}
                      onClick={() => setQuotes({ pin: i })}
                      className={`shrink-0 text-xs font-semibold ${quotes.pin === i ? "text-blue-700" : "text-zinc-400 hover:text-zinc-700"}`}
                    >
                      {quotes.pin === i ? "Pinned" : "Pin"}
                    </button>
                  ) : null}
                  <button type="button" aria-label="Edit quote" onClick={() => setEditing(i)} className="shrink-0 text-sm text-zinc-400 hover:text-zinc-900">
                    ✎
                  </button>
                  <button type="button" aria-label="Remove quote" onClick={() => removeAt(i)} className="shrink-0 text-xs text-zinc-400 hover:text-red-600">
                    ✕
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="space-y-2">
        <Caps>Add a quote</Caps>
        <div className="relative">
          <textarea
            rows={3}
            maxLength={MAX_QUOTE_CHARS}
            placeholder="Write a quote…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={full}
            className={`${inputClass} resize-none pb-6`}
          />
          <span className="absolute right-3 bottom-2.5 text-[10px] text-zinc-400 tabular-nums">{`${text.length} / ${MAX_QUOTE_CHARS}`}</span>
        </div>
        <div className="flex gap-2">
          <input type="text" maxLength={MAX_AUTHOR_CHARS} placeholder="Author (optional)" value={author} onChange={(e) => setAuthor(e.target.value)} disabled={full} className={inputClass} />
          <button type="button" onClick={add} disabled={full || !text.trim()} className={buttonClass("primary", "shrink-0")}>
            Add quote
          </button>
        </div>
        <Hint>{`Up to ${MAX_QUOTES} quotes, ${MAX_QUOTE_CHARS} characters each. Press Enter for a new line; the wallpaper keeps your line breaks.`}</Hint>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- You

export function YouPanel({ api }: { api: EditorApi }) {
  const { config, update } = api;
  return (
    <div className="space-y-4">
      <SectionTitle>You</SectionTitle>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block min-w-0">
          <Label>Birthday</Label>
          <input type="date" max={api.today} value={config.birthday} onChange={(e) => update({ birthday: e.target.value })} className={inputClass} />
        </label>
        <label className="block min-w-0">
          <Label>Life expectancy</Label>
          <div className="relative">
            <input type="number" min={1} max={120} value={config.life} onChange={(e) => update({ life: num(e.target.value, config.life) })} className={`${inputClass} pr-12`} />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-zinc-400">years</span>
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
          <select aria-label="Timezone" value={config.tz} onChange={(e) => update({ tz: Number(e.target.value) })} className={`${inputClass} min-w-0 flex-1`}>
            {api.tzOptions.map((tz) => (
              <option key={tz} value={tz}>
                {formatTz(tz)}
              </option>
            ))}
          </select>
          <button type="button" onClick={api.useMyZone} className={buttonClass("secondary", "shrink-0 text-xs")}>
            Use my zone
          </button>
        </div>
        <Hint className="mt-1.5">When the wallpaper rolls over to the next day.</Hint>
      </div>
      <Hint>Saved on this device automatically.</Hint>
    </div>
  );
}

// ---------------------------------------------------------------- Inspector

const WIDGET_ROWS: { value: LockWidgetRow; label: string }[] = [
  { value: "none", label: "None" },
  { value: "top", label: "Under clock" },
  { value: "bottom", label: "Bottom" },
];

export function CanvasOptions({ api }: { api: EditorApi }) {
  return (
    <div className="space-y-5">
      <div>
        <Caps>Lock screen</Caps>
        <h3 className="mt-1 text-base font-semibold text-zinc-900">Careful areas</h3>
        <Hint className="mt-1">
          iOS draws the date, the clock and your widgets over the wallpaper. Tell the editor where your widgets are and it keeps pieces clear of them.
        </Hint>
      </div>
      <div>
        <Label>Widget row</Label>
        <Segmented label="Widget row" value={api.config.lock.widgets} onChange={(widgets) => api.update({ lock: { widgets } })} options={WIDGET_ROWS} />
      </div>
      <div className="space-y-3">
        <label className="flex items-center justify-between gap-3 text-sm text-zinc-700">
          Smart guides (auto snap)
          <Switch label="Smart guides" checked={api.guidesOn} onChange={api.setGuidesOn} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm text-zinc-700">
          Show the lock screen over the preview
          <Switch label="iOS overlay" checked={api.overlayOn} onChange={api.setOverlayOn} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm text-zinc-700">
          Snap to a 5% grid
          <Switch label="5% grid" checked={api.gridOn} onChange={api.toggleGrid} />
        </label>
      </div>
      <Hint>Hold Alt while dragging to move freely. Arrow keys nudge the selected piece; Shift makes bigger steps.</Hint>
      <button type="button" onClick={api.resetLayout} className={buttonClass("secondary", "w-full")}>
        Reset to the default layout
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

const SCREEN_ALIGNS = [
  ["left", "⇤", "Left edge"],
  ["center", "↔", "Centre"],
  ["right", "⇥", "Right edge"],
  ["top", "⤒", "Top of the free area"],
  ["middle", "↕", "Middle of the free area"],
  ["bottom", "⤓", "Bottom of the free area"],
] as const;

const ANCHORS: { value: PieceAlign; label: string }[] = [
  { value: "left", label: "Left" },
  { value: "center", label: "Centre" },
  { value: "right", label: "Right" },
];

export function Inspector({ api, onDone }: { api: EditorApi; onDone?: () => void }) {
  const { config } = api;
  const ids = api.selectedIds;
  const widget = ids.length === 1 ? config.widgets.find((w) => w.id === ids[0]) : undefined;
  const palette = resolvePalette(config);

  const alignButtons = (
    <div className="grid grid-cols-6 gap-1.5">
      {SCREEN_ALIGNS.map(([mode, glyph, title]) => (
        <button
          key={mode}
          type="button"
          title={title}
          aria-label={title}
          onClick={() => api.alignToScreen(mode)}
          className="flex h-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-sm text-zinc-800 hover:border-blue-500"
        >
          {glyph}
        </button>
      ))}
    </div>
  );

  if (ids.length > 1) {
    return (
      <div className="space-y-4">
        <div>
          <Caps>Selection</Caps>
          <h3 className="mt-1 text-base font-semibold text-zinc-900">{`${ids.length} pieces`}</h3>
          <Hint className="mt-1">Drag them together, or line them up.</Hint>
        </div>
        <Field label="Line up">{alignButtons}</Field>
        <button type="button" onClick={() => api.select([])} className={buttonClass("secondary", "w-full")}>
          Deselect
        </button>
      </div>
    );
  }
  if (!widget) return <CanvasOptions api={api} />;

  const item = WIDGET_CATALOG.find((i) => i.id === widget.id);
  const patch = (p: Partial<PlacedWidget>) => api.patchPiece(widget.id, p);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <Caps>Selected piece</Caps>
          <h3 className="mt-1 text-base font-semibold text-zinc-900">{item?.label ?? widget.id}</h3>
        </div>
        {onDone ? (
          <button type="button" onClick={onDone} className={buttonClass("secondary", "px-3 py-1.5 text-xs")}>
            Done
          </button>
        ) : null}
      </div>

      <Field label="Design">
        <div className="grid grid-cols-3 gap-2">
          {(item?.variants ?? []).map((v) => {
            const active = v.id === widget.variant;
            return (
              <button key={v.id} type="button" aria-pressed={active} onClick={() => patch({ variant: v.id })} className="text-center">
                <span className={`block rounded-[14px] border-2 ${active ? "border-blue-500" : "border-transparent"}`}>
                  <PieceThumb api={api} id={widget.id} variant={v.id} u={0.2} />
                </span>
                <span className={`mt-1 block text-[11px] ${active ? "font-semibold text-zinc-900" : "text-zinc-500"}`}>{v.label}</span>
              </button>
            );
          })}
        </div>
      </Field>

      {widget.id === "text" ? (
        <Field label="Your text">
          <input type="text" maxLength={MAX_TEXT_CHARS} placeholder="Make it count." value={config.text} onChange={(e) => api.update({ text: e.target.value })} className={inputClass} />
        </Field>
      ) : null}
      {goalIndex(widget.id) >= 0 ? <GoalFields api={api} index={goalIndex(widget.id)} /> : null}
      {widget.variant === "ring" && (widget.id === "daysLife" || goalIndex(widget.id) >= 0) ? (
        <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5">
          <span className="text-sm font-semibold text-zinc-900">Rings</span>
          <RingFields api={api} />
          <Hint>These settings are shared with the island bar.</Hint>
        </div>
      ) : null}
      {widget.id === "quote" ? <QuoteStyleFields api={api} /> : null}
      {widget.id === "quote" ? (
        <button type="button" onClick={() => api.goto("quotes")} className={buttonClass("secondary", "w-full")}>
          Edit my quotes
        </button>
      ) : null}

      <Slider label="Size" display={`${Math.round(widget.size * 100)}%`} min={0.4} max={2.5} step={0.01} value={widget.size} onChange={(size) => patch({ size })} />
      <Field label="Colour">
        <Swatches value={widget.color} options={["#ffffff", "#111111", palette.accent, ...api.photoPalette]} onChange={(color) => patch({ color })} themeLabel="The theme's text colour" />
      </Field>
      <Slider label="Opacity" display={`${Math.round(widget.opacity * 100)}%`} min={0.1} max={1} step={0.01} value={widget.opacity} onChange={(opacity) => patch({ opacity })} />

      <Field label="Anchor">
        <Segmented label="Anchor" value={widget.align} onChange={(align) => patch({ align, x: align === "left" ? 7 : align === "right" ? 93 : 50 })} options={ANCHORS} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="X %">
          <input
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={Math.round(widget.x * 10) / 10}
            onChange={(e) => patch({ x: Math.min(100, Math.max(0, num(e.target.value, widget.x))) })}
            className={inputClass}
          />
        </Field>
        <Field label="Y %">
          <input
            type="number"
            min={0}
            max={95}
            step={0.5}
            value={Math.round(widget.y * 10) / 10}
            onChange={(e) => patch({ y: Math.min(95, Math.max(0, num(e.target.value, widget.y))) })}
            className={inputClass}
          />
        </Field>
      </div>
      <Field label="Place on screen">{alignButtons}</Field>

      <Field label="Layer">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => api.reorder(widget.id, 1)} className={buttonClass("secondary", "px-2 text-xs")}>
            Bring forward
          </button>
          <button type="button" onClick={() => api.reorder(widget.id, -1)} className={buttonClass("secondary", "px-2 text-xs")}>
            Send back
          </button>
        </div>
      </Field>
      <button type="button" onClick={() => api.togglePiece(widget.id, false)} className={buttonClass("danger", "w-full")}>
        Remove from wallpaper
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Import / export

export function LayoutTextTools({ api, origin, onApplied }: { api: EditorApi; origin: string; onApplied: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState("");
  const result: ImportResult | null = text.trim() ? parseInstruction(text, api.config) : null;

  const copy = async (what: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("failed");
    }
  };
  const paste = async () => {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      /* the browser refused clipboard access: the user can paste by hand */
    }
  };
  const apply = () => {
    if (!result?.ok) return;
    const next = result.config;
    api.set(() => next);
    api.select([]);
    setText("");
    setOpen(false);
    onApplied();
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4">
      <Caps className="mb-3">Layout as text</Caps>
      {open ? (
        <div className="space-y-3">
          <textarea
            rows={9}
            spellCheck={false}
            aria-label="Layout JSON"
            placeholder="Paste the JSON an AI wrote for you, from { to }"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={`${inputClass} resize-y font-mono text-xs`}
          />
          {result && !result.ok ? <Note>{result.error}</Note> : null}
          {result?.ok ? (
            <div className="space-y-2">
              <Caps>What will change</Caps>
              <ul className="space-y-1">
                {result.summary.map((line) => (
                  <li key={line} className="flex gap-2 text-xs text-zinc-700">
                    <span className="font-bold text-green-600">✓</span>
                    {line}
                  </li>
                ))}
              </ul>
              {result.notes.length ? (
                <div className="rounded-xl bg-amber-50 px-3 py-2.5">
                  <p className="text-xs font-semibold text-amber-800">{`${result.notes.length} ${result.notes.length === 1 ? "thing" : "things"} changed or skipped`}</p>
                  <ul className="mt-1 space-y-1">
                    {result.notes.map((note) => (
                      <li key={note} className="text-xs leading-relaxed text-amber-700">
                        {note}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={paste} className={buttonClass("secondary", "text-xs")}>
              Paste from clipboard
            </button>
            <span className="flex-1" />
            <button type="button" onClick={() => setOpen(false)} className={buttonClass("secondary", "text-xs")}>
              Cancel
            </button>
            <button type="button" onClick={apply} disabled={!result?.ok} className={buttonClass("primary", "text-xs")}>
              Apply layout
            </button>
          </div>
          <Hint>Your birthday, timezone and photo stay as they are. Undo restores the layout you had.</Hint>
        </div>
      ) : (
        <div className="space-y-2">
          <button type="button" onClick={() => setOpen(true)} className={buttonClass("secondary", "w-full")}>
            Import layout…
          </button>
          <button type="button" onClick={() => copy("json", JSON.stringify(toInstruction(api.config), null, 2))} className={buttonClass("secondary", "w-full")}>
            {copied === "json" ? "Copied ✓" : "Copy layout as JSON"}
          </button>
          <button type="button" onClick={() => copy("prompt", buildPrompt(api.config))} className={buttonClass("primary", "w-full")}>
            {copied === "prompt" ? "Copied ✓" : "Copy AI prompt"}
          </button>
          {copied === "failed" ? <Note>Your browser blocked the clipboard. Open the AI guide and copy from there.</Note> : null}
          <Hint>
            Copy the prompt into any AI chat, attach your wallpaper image, and paste its answer into Import layout.{" "}
            <a href={`${origin}/guide.md`} target="_blank" rel="noreferrer" className="font-medium text-blue-600 hover:underline">
              Open the AI guide ↗
            </a>
          </Hint>
        </div>
      )}
    </section>
  );
}
