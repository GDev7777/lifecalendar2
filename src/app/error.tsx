"use client";

import { useEffect } from "react";
import { CLOUD_STORAGE_KEY, STORAGE_KEY } from "@/lib/config";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  function resetSavedLayout() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(CLOUD_STORAGE_KEY);
    } catch {
      // storage blocked: reload anyway
    }
    window.location.reload();
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-medium">Something went wrong</h1>
      <p className="max-w-md text-sm text-neutral-400">
        Try again first. If it keeps happening, your saved layout may be the cause. Resetting it clears the layout and
        cloud link stored in this browser; a cloud-saved wallpaper keeps working.
      </p>
      {error.message ? <p className="max-w-md font-mono text-xs text-neutral-500">{error.message}</p> : null}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-medium text-black"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={resetSavedLayout}
          className="rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm text-neutral-200 hover:border-orange-400"
        >
          Reset saved layout
        </button>
      </div>
    </main>
  );
}
