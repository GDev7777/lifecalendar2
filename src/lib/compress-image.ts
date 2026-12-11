export async function compressImage(file: File, maxSide = 2560): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not compress image");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85);
  });
  if (!blob) throw new Error("Could not compress image");
  return blob;
}

/**
 * A few colours that stand out in an image, most prominent first, as #rrggbb. Used to suggest accents that
 * match an uploaded photo. Works on a tiny copy, so it is instant.
 */
export async function extractPalette(file: Blob, count = 5): Promise<string[]> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.drawImage(bitmap, 0, 0, 32, 64);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, 32, 64);
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bucket.n++;
    bucket.r += data[i];
    bucket.g += data[i + 1];
    bucket.b += data[i + 2];
    buckets.set(key, bucket);
  }
  const scored = [...buckets.values()].map((bucket) => {
    const r = bucket.r / bucket.n;
    const g = bucket.g / bucket.n;
    const b = bucket.b / bucket.n;
    const max = Math.max(r, g, b);
    const saturation = max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
    return { r, g, b, score: bucket.n * (0.25 + saturation) };
  });
  scored.sort((a, b) => b.score - a.score);
  const picked: { r: number; g: number; b: number }[] = [];
  for (const c of scored) {
    if (picked.length >= count) break;
    if (picked.every((q) => Math.abs(q.r - c.r) + Math.abs(q.g - c.g) + Math.abs(q.b - c.b) > 90)) picked.push(c);
  }
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return picked.map((c) => `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`);
}
