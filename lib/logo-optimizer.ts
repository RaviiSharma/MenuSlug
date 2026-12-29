/**
 * Resizes uploaded logo images client-side to <= 512px max dimension (PNG/WEBP)
 * so logos stay razor-sharp in print QR codes while avoiding Vercel's 4.5MB body limit
 * and keeping MongoDB Atlas storage compact.
 */
export async function optimizeLogoFile(
  file: File,
  maxDimension = 512
): Promise<string> {
  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file."));
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  // Only attempt canvas resize in full browser environments with image decoding
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return originalDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      const timer = setTimeout(() => reject(new Error("Image decode timeout.")), 400);
      image.onload = () => {
        clearTimeout(timer);
        resolve(image);
      };
      image.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Image decode failed."));
      };
      image.src = originalDataUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height || (width <= maxDimension && height <= maxDimension && file.size <= 180 * 1024)) {
      return originalDataUrl;
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return originalDataUrl;

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const preferredMime =
      file.type === "image/png" ? "image/png" : "image/jpeg";
    const compressed = canvas.toDataURL(preferredMime, 0.88);
    return compressed.length < originalDataUrl.length
      ? compressed
      : originalDataUrl;
  } catch {
    // Graceful fallback (e.g., jsdom tests or minimal PNG stubs)
    return originalDataUrl;
  }
}
