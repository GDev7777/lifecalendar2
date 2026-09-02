import { put } from "@vercel/blob";

export const runtime = "nodejs";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json(
      { error: "Blob is not configured. Paste a public image URL instead." },
      { status: 501 },
    );
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) {
    return Response.json({ error: "Missing file" }, { status: 400 });
  }
  const type = file.type || "image/jpeg";
  if (!ALLOWED.has(type)) {
    return Response.json({ error: "Use JPEG, PNG, or WebP" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: "Image must be under 4 MB" }, { status: 400 });
  }

  const blob = await put(`bg/${Date.now()}.jpg`, file, {
    access: "public",
    addRandomSuffix: true,
  });
  return Response.json({ url: blob.url });
}
