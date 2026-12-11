import { get } from "@vercel/blob";
import { ImageResponse } from "@vercel/og";
import type { NextRequest } from "next/server";
import type { ReactElement } from "react";
import { isApiKeyValid } from "@/lib/access";
import { ComposedWallpaper } from "@/lib/compose";
import {
  DEFAULT_CONFIG,
  decodeConfig,
  isBlobUrl,
  isCloudId,
  normalizeConfig,
  num,
  type WallpaperConfig,
} from "@/lib/config";
import { LegacyWallpaper } from "@/lib/legacy-wallpaper";
import { resolveBackground } from "@/lib/resolve-bg";
import { computeLifeStats, isBirthday, secondsUntilNextMidnight } from "@/lib/time";

export const runtime = "edge";

/** Short CDN cache on u-mode errors, so a bot re-hitting a dead link does not cost a Blob read per request. */
const ERROR_CACHE = {
  "cdn-cache-control": "public, s-maxage=60",
  "vercel-cdn-cache-control": "public, s-maxage=60",
};

const MAX_CONFIG_BLOB_BYTES = 64 * 1024;

function text(body: string, status: number, headers?: Record<string, string>): Response {
  return new Response(body, { status, headers });
}

/**
 * Keep keys lowercase: if these are ever passed to ImageResponse again, a capitalised key would append
 * to @vercel/og's lowercase default instead of replacing it. No stale-while-revalidate: on a
 * once-a-day fetch it would serve yesterday's image.
 */
function cacheHeaders(tzMinutes: number, maxTtl = Infinity): Record<string, string> {
  const ttl = Math.min(secondsUntilNextMidnight(tzMinutes), maxTtl);
  return {
    "cache-control": "public, max-age=0, must-revalidate",
    "cdn-cache-control": `public, s-maxage=${ttl}`,
    "vercel-cdn-cache-control": `public, s-maxage=${ttl}`,
    "x-robots-tag": "noindex, noimageindex",
  };
}

type WallpaperFont = { name: string; data: ArrayBuffer; weight: 400 | 600; style: "normal" };

// The composed wallpaper draws with Geist Regular and SemiBold, the same two files the editor preview loads.
// Fetched once per instance; a failed fetch is retried on the next request instead of being cached.
let wallpaperFonts: Promise<WallpaperFont[]> | null = null;
function loadWallpaperFonts(): Promise<WallpaperFont[]> {
  wallpaperFonts ??= Promise.all([
    fetch(new URL("../../../../public/fonts/Geist-Regular.ttf", import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL("../../../../public/fonts/Geist-SemiBold.ttf", import.meta.url)).then((r) => r.arrayBuffer()),
  ])
    .then(([regular, semiBold]): WallpaperFont[] => [
      { name: "Geist", data: regular, weight: 400, style: "normal" },
      { name: "Geist", data: semiBold, weight: 600, style: "normal" },
    ])
    .catch((err: unknown) => {
      wallpaperFonts = null;
      throw err;
    });
  return wallpaperFonts;
}

/** Buffers the whole PNG so a satori throw becomes a catchable error instead of a truncated 200. */
async function renderPng(tree: ReactElement, config: WallpaperConfig, fonts?: WallpaperFont[], maxTtl?: number): Promise<Response> {
  const png = await new ImageResponse(tree, { width: config.width, height: config.height, ...(fonts ? { fonts } : {}) }).arrayBuffer();
  return new Response(png, {
    status: 200,
    headers: { "content-type": "image/png", ...cacheHeaders(config.tz, maxTtl) },
  });
}

/**
 * A saved (`u=`) wallpaper keeps one URL while its layout changes, so it is cached only briefly: a change
 * saved in the editor reaches the Shortcut within minutes instead of at midnight.
 */
const CLOUD_TTL_SECONDS = 300;

async function renderComposed(config: WallpaperConfig, maxTtl?: number): Promise<Response> {
  const stats = computeLifeStats(config.birthday, config.life, Date.now(), config.tz);
  const bg = isBlobUrl(config.bg) ? await resolveBackground(config.bg) : config.bg;
  return renderPng(<ComposedWallpaper config={{ ...config, bg }} stats={stats} />, config, await loadWallpaperFonts(), maxTtl);
}

async function renderLegacy(config: WallpaperConfig): Promise<Response> {
  const stats = computeLifeStats(config.birthday, config.life, Date.now(), config.tz);
  return renderPng(<LegacyWallpaper stats={stats} />, config);
}

async function loadCloudConfig(id: string): Promise<WallpaperConfig | null> {
  const result = await get(`configs/${id}.json`, { access: "public" });
  if (!result || result.statusCode !== 200) return null;
  if (result.blob.size > MAX_CONFIG_BLOB_BYTES) {
    await result.stream.cancel();
    return null;
  }
  try {
    const stored = JSON.parse(await new Response(result.stream).text()) as { config?: Partial<WallpaperConfig> } | null;
    return normalizeConfig(stored?.config);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // Only the `key=` parameter, never the login cookie: the response is CDN-cached by URL, so a
    // cookie-authorised render would be served to anyone requesting the same URL without the key.
    if (!(await isApiKeyValid(searchParams.get("key")))) {
      return text('Missing or wrong "key" parameter', 401, { "cache-control": "no-store" });
    }

    const id = searchParams.get("u");
    if (id !== null) {
      if (!isCloudId(id)) return text('Invalid "u" id', 400);
      if (!process.env.BLOB_READ_WRITE_TOKEN) return text("Cloud wallpapers are not enabled on this deployment", 501);
      const config = await loadCloudConfig(id);
      if (!config) return text("No wallpaper saved under that id", 404, ERROR_CACHE);
      if (!config.birthday) return text("Saved wallpaper has no birthday", 400, ERROR_CACHE);
      return await renderComposed(config, CLOUD_TTL_SECONDS);
    }

    const encoded = searchParams.get("c");
    if (encoded !== null) {
      const config = decodeConfig(encoded);
      if (!config) return text('Invalid "c" config', 400);
      return await renderComposed(config);
    }

    const birthday = searchParams.get("birthday");
    if (birthday === null) return text('Missing "birthday" query parameter (format: YYYY-MM-DD)', 400);
    if (!isBirthday(birthday)) return text('Invalid "birthday" (format: YYYY-MM-DD, not in the future)', 400);
    return await renderLegacy(
      normalizeConfig({
        birthday,
        width: num(searchParams.get("width"), DEFAULT_CONFIG.width),
        height: num(searchParams.get("height"), DEFAULT_CONFIG.height),
        life: num(searchParams.get("life"), DEFAULT_CONFIG.life),
        tz: num(searchParams.get("tz"), DEFAULT_CONFIG.tz),
      }),
    );
  } catch (err) {
    console.error("[api/life]", err);
    return text("Internal Server Error", 500);
  }
}
