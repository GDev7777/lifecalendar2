// Server-only. Pulls in node:crypto and @vercel/blob (which reads BLOB_READ_WRITE_TOKEN), so never
// import it from a client component or from the lib modules the editor uses. The `server-only`
// package is not installed, so nothing enforces this at build time.
//
// `.ts` extension on the config import on purpose: like ./config.ts and ./time.ts this module is
// loaded directly by `node` scripts (no bundler), which need explicit extensions.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { del, get, list, put } from "@vercel/blob";
import { normalizeConfig, type WallpaperConfig } from "./config.ts";

/** Shape of `configs/<id>.json`. `editKeyHash` is the sha256 hex of the private edit key. */
export type ConfigDoc = { v: 1; editKeyHash: string; config: WallpaperConfig };

/** Cap on a `POST /api/config` body. A normalized config is a few hundred bytes. */
export const MAX_CONFIG_BODY_BYTES = 64 * 1024;

const NOT_CONFIGURED = "Cloud save isn't set up on this deployment";
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

const PUT_OPTIONS = {
  access: "public",
  addRandomSuffix: false,
  allowOverwrite: true,
  cacheControlMaxAge: 60,
} as const;

export function newCloudId(): string {
  return randomBytes(16).toString("base64url");
}

export function newEditKey(): string {
  return randomBytes(24).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Constant-time compare. Lengths are checked first because timingSafeEqual throws on unequal buffers. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function editKeyMatches(editKey: string, editKeyHash: string): boolean {
  return safeEqual(sha256Hex(editKey), editKeyHash);
}

export function jsonError(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** 501 when this deployment has no Blob token, else null. */
export function gateRead(): Response | null {
  return process.env.BLOB_READ_WRITE_TOKEN ? null : jsonError(501, NOT_CONFIGURED);
}

/**
 * 501 when the deployment can't write, 401 when the shared upload key is missing or wrong, else null.
 * The key is never logged or echoed.
 */
export function gateWrite(req: Request): Response | null {
  const uploadKey = process.env.UPLOAD_KEY;
  if (!process.env.BLOB_READ_WRITE_TOKEN || !uploadKey) return jsonError(501, NOT_CONFIGURED);
  const provided = req.headers.get("x-upload-key");
  if (!provided || !safeEqual(provided, uploadKey)) return jsonError(401, "Upload key is missing or wrong");
  return null;
}

/** Declared body size, or 0 when the header is absent or unreadable. Callers still cap what they read. */
export function contentLength(req: Request): number {
  const raw = req.headers.get("content-length");
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : 0;
}

export function configPath(id: string): string {
  return `configs/${id}.json`;
}

/** Everything stored for one layout's photo starts with this (ids all have the same length, so prefixes never collide). */
export function bgPrefix(id: string): string {
  return `bg/${id}`;
}

/** A new path for every upload: the wallpaper is cached by its URL, so a replaced photo needs a new address to show. */
export function bgPath(id: string, stamp: string): string {
  return `${bgPrefix(id)}-${stamp}.jpg`;
}

/** Null for anything that isn't a document we wrote. The config is re-normalized on every read. */
export function parseConfigDoc(text: string): ConfigDoc | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return null;
    const { editKeyHash, config } = parsed as { editKeyHash?: unknown; config?: unknown };
    if (typeof editKeyHash !== "string" || !SHA256_HEX_RE.test(editKeyHash)) return null;
    return { v: 1, editKeyHash, config: normalizeConfig(config as Partial<WallpaperConfig> | undefined) };
  } catch {
    return null;
  }
}

/** Reads `configs/<id>.json`. Null when missing or unreadable; a missing blob never throws. */
export async function readConfigDoc(id: string): Promise<ConfigDoc | null> {
  const result = await get(configPath(id), { access: "public" });
  if (!result || result.statusCode !== 200) return null;
  if (result.blob.size > MAX_CONFIG_BODY_BYTES) {
    await result.stream.cancel();
    return null;
  }
  return parseConfigDoc(await new Response(result.stream).text());
}

export async function writeConfigDoc(id: string, doc: ConfigDoc): Promise<void> {
  await put(configPath(id), JSON.stringify(doc), { ...PUT_OPTIONS, contentType: "application/json" });
}

/**
 * Stores the photo under a fresh path and removes this layout's earlier photos, so nothing accumulates.
 * Returns the public URL. A failed clean-up only leaves an old file behind, so it never fails the upload.
 */
export async function writeBackground(id: string, file: Blob): Promise<string> {
  const blob = await put(bgPath(id, Date.now().toString(36)), file, { ...PUT_OPTIONS, contentType: "image/jpeg" });
  try {
    const old = (await list({ prefix: bgPrefix(id), limit: 100 })).blobs.map((b) => b.url).filter((url) => url !== blob.url);
    if (old.length) await del(old);
  } catch (err) {
    console.error("[bg] could not remove earlier photos:", err instanceof Error ? err.message : err);
  }
  return blob.url;
}

/** JPEG magic bytes FF D8 FF. `file.type` is client-supplied and deliberately ignored. */
export async function isJpeg(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return head.length === 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}
