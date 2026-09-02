"use client";

import { useRef, useState } from "react";
import { cloudWallpaperUrl, editUrl, wallpaperUrl, type CloudRef, type WallpaperConfig } from "@/lib/config";

type LinkRowProps = {
  label: string;
  value: string;
  helper?: string;
};

function LinkRow({ label, value, helper }: LinkRowProps) {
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
    <div className="space-y-1">
      <span className="text-sm text-neutral-300">{label}</span>
      <div className="flex gap-1">
        <input
          ref={inputRef}
          type="text"
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-neutral-300"
        />
        <button
          type="button"
          onClick={copy}
          className="shrink-0 rounded-lg bg-orange-500 px-3 py-2 text-sm font-medium text-black"
        >
          {state === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      {state === "manual" ? <p className="text-xs text-amber-400">Select and copy manually</p> : null}
      {helper ? <p className="text-xs text-neutral-500">{helper}</p> : null}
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
};

export default function LinksPanel({ origin, config, cloud, canShare }: LinksPanelProps) {
  if (!canShare || !origin) {
    return <p className="text-xs text-neutral-500">Set your birthday to get a wallpaper link for your Shortcut.</p>;
  }

  const statelessLink = wallpaperUrl(origin, config);

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-neutral-200">Links</p>

      {cloud ? (
        <div className="space-y-3">
          <LinkRow label="Wallpaper link" value={cloudWallpaperUrl(origin, cloud.id)} />
          <LinkRow label="Edit link (private)" value={editUrl(origin, cloud)} />
          <p className="text-xs text-neutral-500">
            Paste the wallpaper link into your Shortcut once. Edit here anytime; the phone picks it up next morning.
          </p>
        </div>
      ) : null}

      <LinkRow
        label="Stateless link"
        value={statelessLink}
        helper="Works without cloud. Changes need re-pasting into the Shortcut."
      />

      <p className="text-xs text-neutral-500">
        These links contain your birthday. Share the wallpaper link only with people you trust.
      </p>

      <a
        href={statelessLink}
        target="_blank"
        rel="noreferrer"
        className="block text-center text-sm text-neutral-400 underline-offset-2 hover:text-white hover:underline"
      >
        Open PNG in a new tab
      </a>

      <details className="rounded-lg border border-neutral-800 p-3 text-sm">
        <summary className="cursor-pointer text-neutral-200">Set up the iOS Shortcut</summary>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs text-neutral-300">
          {SHORTCUT_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-neutral-500">Verified on iOS 17/18. Apple renames these actions between versions.</p>
      </details>
    </div>
  );
}
