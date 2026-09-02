import { isCloudId, isCloudKey, normalizeConfig, type WallpaperConfig } from "@/lib/config";
import {
  MAX_CONFIG_BODY_BYTES,
  contentLength,
  editKeyMatches,
  gateRead,
  gateWrite,
  jsonError,
  newCloudId,
  newEditKey,
  readConfigDoc,
  sha256Hex,
  writeConfigDoc,
} from "@/lib/cloud-server";

export const runtime = "nodejs";

const NO_STORE = { "cache-control": "no-store" };
const NOT_FOUND = "No cloud layout with that id";
const WRONG_KEY = "Wrong edit key";

type SaveBody = { config?: unknown; id?: unknown; editKey?: unknown };

function parseBody(text: string): SaveBody | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as SaveBody) : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const denied = gateWrite(req);
    if (denied) return denied;
    if (contentLength(req) > MAX_CONFIG_BODY_BYTES) return jsonError(413, "Layout is too large");

    const text = await req.text();
    if (Buffer.byteLength(text, "utf8") > MAX_CONFIG_BODY_BYTES) return jsonError(413, "Layout is too large");
    const body = parseBody(text);
    if (!body) return jsonError(400, "Expected a JSON object");

    const config = normalizeConfig(body.config as Partial<WallpaperConfig> | undefined);
    if (!config.birthday) return jsonError(400, "Set a birthday first");

    const { id, editKey } = body;
    if (id === undefined || id === null || id === "") {
      const newId = newCloudId();
      const newKey = newEditKey();
      await writeConfigDoc(newId, { v: 1, editKeyHash: sha256Hex(newKey), config });
      return Response.json({ id: newId, editKey: newKey }, { headers: NO_STORE });
    }

    if (!isCloudId(id) || !isCloudKey(editKey)) return jsonError(400, "Invalid id or edit key");
    const existing = await readConfigDoc(id);
    if (!existing) return jsonError(404, NOT_FOUND);
    if (!editKeyMatches(editKey, existing.editKeyHash)) return jsonError(403, WRONG_KEY);

    await writeConfigDoc(id, { v: 1, editKeyHash: existing.editKeyHash, config });
    return Response.json({ id }, { headers: NO_STORE });
  } catch (err) {
    console.error(err);
    return jsonError(500, "Something went wrong");
  }
}

export async function GET(req: Request) {
  try {
    const denied = gateRead();
    if (denied) return denied;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("u");
    const key = searchParams.get("k");
    if (!isCloudId(id) || !isCloudKey(key)) return jsonError(400, "Invalid edit link");

    const doc = await readConfigDoc(id);
    if (!doc) return jsonError(404, NOT_FOUND);
    if (!editKeyMatches(key, doc.editKeyHash)) return jsonError(403, WRONG_KEY);

    return Response.json({ config: doc.config }, { headers: NO_STORE });
  } catch (err) {
    console.error(err);
    return jsonError(500, "Something went wrong");
  }
}
