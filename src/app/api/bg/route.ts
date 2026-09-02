import { MAX_BG_BYTES, isCloudId, isCloudKey } from "@/lib/config";
import {
  contentLength,
  editKeyMatches,
  gateWrite,
  isJpeg,
  jsonError,
  readConfigDoc,
  writeBackground,
} from "@/lib/cloud-server";

export const runtime = "nodejs";

const TOO_LARGE = "Photo must be under 4 MB";

export async function POST(req: Request) {
  try {
    const denied = gateWrite(req);
    if (denied) return denied;
    if (contentLength(req) > MAX_BG_BYTES + 4096) return jsonError(413, TOO_LARGE);

    const form = await req.formData().catch(() => null);
    if (!form) return jsonError(400, "Expected a multipart form");
    const id = form.get("id");
    const editKey = form.get("editKey");
    const file = form.get("file");
    if (!isCloudId(id) || !isCloudKey(editKey)) return jsonError(400, "Invalid id or edit key");
    if (!(file instanceof Blob)) return jsonError(400, "Missing file");
    if (file.size > MAX_BG_BYTES) return jsonError(413, TOO_LARGE);
    if (!(await isJpeg(file))) return jsonError(400, "Only JPEG photos are accepted");

    const doc = await readConfigDoc(id);
    if (!doc) return jsonError(404, "Save to cloud first");
    if (!editKeyMatches(editKey, doc.editKeyHash)) return jsonError(403, "Wrong edit key");

    const url = await writeBackground(id, file);
    return Response.json({ url });
  } catch (err) {
    console.error(err);
    return jsonError(500, "Something went wrong");
  }
}
