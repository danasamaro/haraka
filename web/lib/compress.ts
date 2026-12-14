// Shrinks a photo in the browser BEFORE upload (phone photos are 4-12 MB and would be refused / slow to send).
// The server then compresses again to its final small size, so this only has to get the file comfortably under the upload limit.
export async function compressImage(file: File, maxSide = 2000, target = 1_500_000): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (!g) return file;
    g.drawImage(bmp, 0, 0, w, h); bmp.close?.();
    for (const type of ['image/webp', 'image/jpeg']) for (const q of [0.88, 0.8, 0.72, 0.64]) {
      const blob = await new Promise<Blob | null>(r => c.toBlob(r, type, q));
      if (blob && blob.type === type && blob.size <= target) return new File([blob], file.name.replace(/\.\w+$/, '') + (type === 'image/webp' ? '.webp' : '.jpg'), { type });
    }
  } catch { /* unreadable here (e.g. HEIC): send the original and let the server decide */ }
  return file;
}
export const kb = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB');
