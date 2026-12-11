/** Center-crop an image file to a square JPEG, for profile pictures and map icons. */
export async function squareImage(file: File, size = 256): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read that image.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process that image."))), "image/jpeg", 0.88),
  );
}

/** Short-lived link to a private storage object, or null. */
export async function signedImageUrl(bucket: string, path: string | null | undefined) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path.split("?")[0]!, 60 * 60);
  return data?.signedUrl ?? null;
}
