import type { ReactNode } from "react";

/** Small building blocks for the settings and login pages. Light surfaces, black primary, blue accent. */

export function Card({ title, right, children, className = "" }: { title?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-zinc-200 bg-white p-4 ${className}`}>
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">{title}</h2>
          {right}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <span className="mb-1.5 block text-xs font-medium text-zinc-500">{children}</span>;
}

export function Caps({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-[11px] font-semibold tracking-[0.08em] text-zinc-400 uppercase ${className}`}>{children}</p>;
}

export function Hint({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs leading-relaxed text-zinc-400 ${className}`}>{children}</p>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-700">{children}</p>;
}

export const inputClass =
  "w-full rounded-xl border border-zinc-200 bg-zinc-100/70 px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-blue-500 focus:bg-white";

const buttonKinds = {
  primary: "bg-zinc-900 font-semibold text-white hover:bg-zinc-700",
  secondary: "border border-zinc-200 bg-white font-medium text-zinc-900 hover:border-zinc-400",
  ghost: "font-medium text-zinc-500 hover:text-zinc-900",
  danger: "border border-zinc-200 bg-white font-medium text-red-600 hover:border-red-300",
} as const;

export function buttonClass(kind: keyof typeof buttonKinds = "primary", extra = "") {
  return `inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${buttonKinds[kind]} ${extra}`;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  size = "md",
}: {
  label: string;
  value: T | null;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  size?: "sm" | "md";
}) {
  const pad = size === "sm" ? "py-1 text-[11px]" : "py-1.5 text-xs";
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl border border-zinc-200 bg-zinc-100 p-[3px]">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-w-0 flex-1 rounded-lg border px-1 leading-tight ${pad} ${
              active ? "border-zinc-300 bg-white font-semibold text-zinc-900 shadow-sm" : "border-transparent font-medium text-zinc-500 hover:text-zinc-800"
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
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-zinc-900" : "bg-zinc-300"}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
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
      <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-500">
        {label}
        <span className="text-zinc-900 tabular-nums">{display}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-zinc-900" />
    </label>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-base font-semibold text-zinc-900">{children}</h3>
      {right}
    </div>
  );
}

/** An on/off chip, such as "Smart guides". */
export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${on ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 bg-white text-zinc-500 hover:text-zinc-800"}`}
    >
      {children}
    </button>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white">{children}</span>;
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white" style={{ width: size, height: size }}>
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    </span>
  );
}
