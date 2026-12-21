// Pictures are made small in the browser before they are sent: a profile picture needs no more than 512 px, and a
// WebP of that size is a few tens of kilobytes. The API accepts PNG, JPEG, GIF and WebP up to 5 MiB, so a browser
// that cannot make a WebP simply sends the original.

export const AVATAR_MAX_SIDE = 512;

// The size that fits within max x max and keeps the proportions. Never larger than the original.
export function fitWithin(width: number, height: number, max: number = AVATAR_MAX_SIDE): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// The picture as a small WebP; the original when the browser cannot decode or encode it.
export async function shrinkImage(file: File): Promise<{ blob: Blob; name: string }> {
  const original = { blob: file as Blob, name: file.name || "avatar" };
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return original;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (!blob || blob.type !== "image/webp") return original;
    return { blob, name: "avatar.webp" };
  } catch {
    return original;
  }
}

// Up to two letters for a user without a picture.
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0] ?? "")[0] ?? "";
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1] ?? "")[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}
