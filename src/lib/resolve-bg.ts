function sniffMime(bytes: Uint8Array, header: string | null): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (header?.startsWith("image/jpeg") || header?.startsWith("image/png") || header?.startsWith("image/webp")) {
    return header.split(";")[0].trim();
  }
  return null;
}

export async function resolveBackground(url: string): Promise<string> {
  if (!/^https?:\/\//i.test(url)) return "";
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8",
        "User-Agent": "LifeCalendarWallpaper/0.1",
      },
      redirect: "follow",
    });
    if (!res.ok) return "";
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > 5 * 1024 * 1024) return "";
    const mime = sniffMime(bytes, res.headers.get("content-type"));
    if (!mime) return "";
    const b64 = Buffer.from(bytes).toString("base64");
    return `data:${mime};base64,${b64}`;
  } catch {
    return "";
  }
}
