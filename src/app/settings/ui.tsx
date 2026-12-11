import type { ReactNode } from "react";

/** Small building blocks for the settings and login pages. Dark neutral surfaces, orange accent. */

export function Card({ title, right, children, className = "" }: { title?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4 ${className}`}>
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold tracking-[0.12em] text-neutral-400 uppercase">{title}</h2>
          {right}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <span className="mb-1.5 block text-xs font-medium text-neutral-400">{children}</span>;
}

export function Hint({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs leading-relaxed text-neutral-500 ${className}`}>{children}</p>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-amber-400">{children}</p>;
}

export const inputClass =
  "w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 outline-none focus:border-orange-500";

const buttonKinds = {
  primary: "bg-orange-500 font-semibold text-neutral-950 hover:bg-orange-400",
  secondary: "border border-neutral-700 bg-neutral-900 font-medium text-neutral-100 hover:border-neutral-500",
  ghost: "font-medium text-neutral-400 hover:text-white",
} as const;

export function buttonClass(kind: keyof typeof buttonKinds = "primary", extra = "") {
  return `inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${buttonKinds[kind]} ${extra}`;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  size = "md",
  accent = false,
}: {
  label: string;
  value: T | null;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  size?: "sm" | "md" | "lg";
  accent?: boolean;
}) {
  const pad = size === "sm" ? "py-1 text-[11px]" : size === "lg" ? "py-2 text-sm" : "py-1.5 text-xs";
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl border border-neutral-800 bg-neutral-950 p-[3px]">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-w-0 flex-1 rounded-lg px-1 leading-tight ${pad} ${
              active
                ? accent
                  ? "border border-orange-500 bg-orange-500/15 font-semibold text-orange-300"
                  : "border border-neutral-700 bg-neutral-800 font-semibold text-white"
                : "border border-transparent font-medium text-neutral-400 hover:text-neutral-200"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-orange-500" : "bg-neutral-700"}`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full transition-all ${checked ? "left-[18px] bg-neutral-950" : "left-0.5 bg-neutral-400"}`}
      />
    </button>
  );
}

export function Slider({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-neutral-400">
        {label}
        <span className="text-neutral-200 tabular-nums">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-orange-500"
      />
    </label>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold text-neutral-100">{children}</h3>
      {right}
    </div>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-orange-500 text-neutral-950"
      style={{ width: size, height: size }}
    >
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    </span>
  );
}
