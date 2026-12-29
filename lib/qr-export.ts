import type { QrDesignConfig } from "./qr-design";
import { renderStyledQrSvg } from "./qr-renderer";

export interface StyledQrExportOptions {
  value: string;
  design: QrDesignConfig;
  restaurantName: string;
  subtitle: string;
  showLabel: boolean;
  slug: string;
}

function triggerDownload(url: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function downloadStyledQrSvg(options: StyledQrExportOptions): void {
  const { svgMarkup } = renderStyledQrSvg(options.value, options.design, {
    idPrefix: "exp-svg",
    includeHeaderLabel: options.restaurantName,
    subtitle: options.subtitle,
    showHeaderLabel: options.showLabel,
  });

  const fullSvg = `<?xml version="1.0" encoding="UTF-8"?>\n${svgMarkup}`;
  const blob = new Blob([fullSvg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const safeSlug = options.slug.trim() || "menu";
  triggerDownload(url, `${safeSlug}-qr-menu.svg`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadStyledQrPng(
  options: StyledQrExportOptions
): Promise<void> {
  const { svgMarkup, width, height } = renderStyledQrSvg(
    options.value,
    options.design,
    {
      idPrefix: "exp-png",
      includeHeaderLabel: options.restaurantName,
      subtitle: options.subtitle,
      showHeaderLabel: options.showLabel,
    }
  );

  // High-DPI print resolution (at least 1200px wide for table tents & signage)
  const targetMinWidth = 1280;
  const scale = Math.max(3, Math.ceil(targetMinWidth / width));

  const svgBlob = new Blob([svgMarkup], {
    type: "image/svg+xml;charset=utf-8",
  });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Could not render styled QR SVG to PNG canvas."));
      image.src = svgUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context is unavailable.");

    // Preserve genuine alpha transparency when transparentBackground is enabled
    if (options.design.transparentBackground) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    } else {
      ctx.fillStyle =
        options.design.frame === "none"
          ? options.design.bgColor.color
          : "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Failed to encode PNG file."));
        },
        "image/png",
        1
      );
    });

    const pngUrl = URL.createObjectURL(pngBlob);
    const safeSlug = options.slug.trim() || "menu";
    triggerDownload(pngUrl, `${safeSlug}-qr-menu.png`);
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
