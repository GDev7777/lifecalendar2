"use client";

import { useRef, useState } from "react";
import { cloudWallpaperUrl, editUrl, wallpaperUrl, type CloudRef, type WallpaperConfig } from "@/lib/config";
import { buttonClass, Card, Hint } from "./ui";

type LinkRowProps = {
  label: string;
  value: string;
  badge?: string;
  helper?: string;
};

function LinkRow({ label, value, badge, helper }: LinkRowProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
      window.setTimeout(() => setState("idle"), 2000);
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      setState("manual");
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="text-xs font-medium text-zinc-500">{label}</span>
        {badge ? (
          <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-blue-700">
            {badge}
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100/70 p-1 pl-3">
        <input
          ref={inputRef}
          type="text"
          readOnly
          aria-label={label}
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 bg-transparent py-1.5 font-mono text-xs text-zinc-700 outline-none"
        />
        <button
          type="button"
          onClick={copy}
          className={buttonClass(state === "copied" ? "secondary" : "primary", "shrink-0 rounded-lg px-3 py-1.5 text-xs")}
        >
          {state === "copied" ? "Copied ✓" : "Copy"}
        </button>
      </div>
      {state === "manual" ? <p className="mt-1 text-xs text-amber-600">Select and copy manually</p> : null}
      {helper ? <Hint className="mt-1.5">{helper}</Hint> : null}
    </div>
  );
}

const SHORTCUT_STEPS = [
  "Open the Shortcuts app and tap Automation at the bottom, then tap + (New Automation).",
  "Choose Time of Day. Set a time such as 6:00, pick Daily, choose Run Immediately, then tap Next.",
  "Tap New Blank Automation. Add the action \"Get Contents of URL\" and paste the wallpaper link into its URL field.",
  "Add the action \"Set Wallpaper\". Choose Lock Screen and turn off \"Show Preview\".",
  "Tap Done.",
];

type LinksPanelProps = {
  origin: string;
  config: WallpaperConfig;
  cloud: CloudRef | null;
  canShare: boolean;
  apiKey: string | null;
};

export default function LinksPanel({ origin, config, cloud, canShare, apiKey }: LinksPanelProps) {
  const [stepsOpen, setStepsOpen] = useState(true);

  if (!canShare || !origin) {
    return (
      <Card title="Links">
        <Hint>Set your birthday to get a wallpaper link for your Shortcut.</Hint>
      </Card>
    );
  }

  const statelessLink = wallpaperUrl(origin, config, apiKey);

  return (
    <>
      <Card title="Links">
        <div className="space-y-4">
          {cloud ? (
            <>
              <LinkRow label="Wallpaper link" badge="SHORTCUT" value={cloudWallpaperUrl(origin, cloud.id, apiKey)} />
              <LinkRow
                label="Edit link"
                badge="PRIVATE"
                value={editUrl(origin, cloud)}
                helper="Paste the wallpaper link into your Shortcut once. Edit here anytime; the phone picks it up next morning."
              />
            </>
          ) : null}

          {apiKey ? (
            <LinkRow
              label="Access key"
              value={apiKey}
              helper='Already in the links here. For an older ?birthday= link, add "&key=" plus this key to the end.'
            />
          ) : null}

          <LinkRow
            label="Stateless link"
            value={statelessLink}
            helper="Works without cloud. Changes need re-pasting into the Shortcut."
          />

          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
            These links contain your birthday{apiKey ? " and this site's access key" : ""}. Share the wallpaper link only
            with people you trust.
          </p>

          <a href={statelessLink} target="_blank" rel="noreferrer" className={buttonClass("secondary", "w-full")}>
            Open PNG in a new tab <span aria-hidden>↗</span>
          </a>
        </div>
      </Card>

      <details
        open={stepsOpen}
        onToggle={(e) => setStepsOpen(e.currentTarget.open)}
        className="group rounded-2xl border border-zinc-200 bg-white p-4"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-zinc-900">
          Set up the iOS Shortcut
          <span aria-hidden className="text-zinc-400 transition group-open:rotate-180">⌄</span>
        </summary>
        <ol className="mt-4 space-y-3">
          {SHORTCUT_STEPS.map((step, i) => (
            <li key={step} className="flex gap-3 text-xs leading-relaxed text-zinc-600">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-[11px] font-semibold text-zinc-900">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <Hint className="mt-3">Verified on iOS 17/18. Apple renames these actions between versions.</Hint>
      </details>
    </>
  );
}
