import { ImageResponse } from "@vercel/og";
import { NextRequest } from "next/server";
import { ComposedWallpaper } from "@/lib/compose";
import { decodeConfig } from "@/lib/config";
import { LegacyWallpaper } from "@/lib/legacy-wallpaper";
import { resolveBackground } from "@/lib/resolve-bg";
import { computeLifeStats } from "@/lib/time";

export const runtime = "edge";

const PNG_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const encoded = searchParams.get("c");

    if (encoded) {
      const config = decodeConfig(encoded);
      if (!config) {
        return new Response('Invalid "c" config', { status: 400 });
      }
      const stats = computeLifeStats(config.birthday, config.life);
      const isDemo = config.bg.startsWith("/demo/");
      let bg = config.bg;
      if (!isDemo && bg) {
        const absolute = bg.startsWith("/") ? new URL(bg, req.url).toString() : bg;
        bg = (await resolveBackground(absolute)) || "";
      }
      return new ImageResponse(<ComposedWallpaper config={{ ...config, bg }} stats={stats} />, {
        width: config.width,
        height: config.height,
        headers: PNG_HEADERS,
      });
    }

    const birthdayStr = searchParams.get("birthday");
    const width = parseInt(searchParams.get("width") || "1170", 10);
    const height = parseInt(searchParams.get("height") || "2532", 10);
    const lifeExpectancy = parseInt(searchParams.get("life") || "80", 10);

    if (!birthdayStr) {
      return new Response('Missing "birthday" query parameter (format: YYYY-MM-DD)', { status: 400 });
    }

    const stats = computeLifeStats(birthdayStr, lifeExpectancy);
    return new ImageResponse(<LegacyWallpaper stats={stats} />, {
      width,
      height,
      headers: PNG_HEADERS,
    });
  } catch {
    return new Response("Internal Server Error", { status: 500 });
  }
}
