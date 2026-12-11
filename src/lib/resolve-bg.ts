import { MAX_BG_BYTES, isBlobUrl } from "./config.ts";

const FETCH_TIMEOUT_MS = 5000;
const BASE64_CHUNK = 0x8000;

/** Edge-safe base64 (no Buffer). Chunked so `fromCharCode` never sees more arguments than the call stack allows. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK));
  }
  return btoa(binary);
}

/** Magic bytes only. WebP is deliberately absent: satori's data-URI path cannot decode it and throws mid-render. */
function sniffImageType(bytes: Uint8Array): "jpeg" | "png" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  return null;
}

/** Reads the whole body, or cancels it and returns null the moment the running total passes `max`. */
async function readCapped(body: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array | null> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Fetches a Vercel Blob image as a data URI for satori. Returns "" for anything it will not serve: a host
 * outside the Blob allowlist, a redirect, a timeout, a body over MAX_BG_BYTES, or anything but JPEG/PNG.
 */
export async function resolveBackground(url: string): Promise<string> {
  if (!isBlobUrl(url)) return "";
  try {
    const res = await fetch(url, {
      headers: { accept: "image/jpeg,image/png" },
      // "manual", not "error": the Edge runtime on Vercel rejects `redirect: "error"` and the photo was silently
      // dropped. A redirect still never gets followed: its 3xx status fails the `res.ok` check below.
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok || !res.body) return "";
    const declared = res.headers.get("content-length");
    if (declared !== null && Number(declared) > MAX_BG_BYTES) {
      await res.body.cancel();
      return "";
    }
    const bytes = await readCapped(res.body, MAX_BG_BYTES);
    if (!bytes || bytes.length === 0) return "";
    const type = sniffImageType(bytes);
    if (!type) return "";
    return `data:image/${type};base64,${bytesToBase64(bytes)}`;
  } catch (err) {
    console.error("[resolve-bg] photo fetch failed:", err instanceof Error ? err.message : err);
    return "";
  }
}
