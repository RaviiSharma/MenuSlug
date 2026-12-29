import QRCode from "qrcode";
import {
  escapeXml,
  getFrameSpec,
  renderLogoPresetSvg,
} from "./qr-assets";
import type {
  ColorStyle,
  QrDesignConfig,
  QrEccLevel,
} from "./qr-design";
import {
  buildCornerBorderPath,
  buildCornerCenterPath,
  buildDotModulePath,
} from "./qr-shapes";

function gradientAttrs(
  id: string,
  colorStyle: ColorStyle
): { def: string; fill: string } {
  const { color, gradient } = colorStyle;
  if (!gradient.enabled) {
    return { def: "", fill: color };
  }

  if (gradient.type === "radial") {
    return {
      def: `<radialGradient id="${id}" cx="50%" cy="50%" r="65%">
        <stop offset="0%" stop-color="${gradient.startColor}"/>
        <stop offset="100%" stop-color="${gradient.endColor}"/>
      </radialGradient>`,
      fill: `url(#${id})`,
    };
  }

  const rad = ((gradient.rotation - 90) * Math.PI) / 180;
  const x1 = Math.round((50 - Math.cos(rad) * 50) * 10) / 10;
  const y1 = Math.round((50 - Math.sin(rad) * 50) * 10) / 10;
  const x2 = Math.round((50 + Math.cos(rad) * 50) * 10) / 10;
  const y2 = Math.round((50 + Math.sin(rad) * 50) * 10) / 10;

  return {
    def: `<linearGradient id="${id}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">
      <stop offset="0%" stop-color="${gradient.startColor}"/>
      <stop offset="100%" stop-color="${gradient.endColor}"/>
    </linearGradient>`,
    fill: `url(#${id})`,
  };
}

function isFinderCell(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

export const QR_QUIET_ZONE_MODULES = 4; // ISO/IEC 18004 standard 4-module white quiet zone

export interface RenderedQrSvg {
  svgMarkup: string;
  width: number;
  height: number;
  matrixSize: number;
}

/**
 * Single source of truth for generating styled QR SVGs (zero third-party APIs).
 * Produces byte-for-byte identical vector output for Live Preview, SVG Download,
 * and high-DPI PNG Canvas Export.
 */
export function renderStyledQrSvg(
  value: string,
  design: QrDesignConfig,
  options?: {
    idPrefix?: string;
    includeHeaderLabel?: string;
    subtitle?: string;
    showHeaderLabel?: boolean;
  }
): RenderedQrSvg {
  const idPrefix = options?.idPrefix ?? "mqr";
  const safeValue = value.trim() || "https://example.com/menu/royal-spice";
  const ecc: QrEccLevel = design.eccLevel;

  const qrData = QRCode.create(safeValue, {
    errorCorrectionLevel: ecc,
  });

  const count = qrData.modules.size;
  const data = qrData.modules.data;
  const isDark = (r: number, c: number): boolean =>
    r >= 0 && c >= 0 && r < count && c < count && Boolean(data[r * count + c]);

  const frameSpec = getFrameSpec(design.frame);
  const qrOuterSize = frameSpec.qrSize;
  const quietModules = QR_QUIET_ZONE_MODULES;
  const totalModules = count + quietModules * 2;
  const moduleSize = qrOuterSize / totalModules;
  const matrixOffset = frameSpec.qrX + quietModules * moduleSize;
  const matrixOffsetY = frameSpec.qrY + quietModules * moduleSize;

  const hasLogo =
    Boolean(design.customLogoDataUrl) || design.logoPreset !== "none";

  // Keep logo cutout tight so Q/H error correction effortlessly recovers hidden modules
  const cutoutRatio = ecc === "H" ? 0.25 : ecc === "Q" ? 0.22 : 0.17;
  const logoOuterSize = hasLogo ? count * moduleSize * cutoutRatio : 0;
  const logoPad = hasLogo ? moduleSize * 0.7 : 0;
  const qrCenterX = matrixOffset + (count * moduleSize) / 2;
  const qrCenterY = matrixOffsetY + (count * moduleSize) / 2;

  const inLogoCutout = (row: number, col: number): boolean => {
    if (!hasLogo) return false;
    const cx = matrixOffset + (col + 0.5) * moduleSize;
    const cy = matrixOffsetY + (row + 0.5) * moduleSize;
    const half = logoOuterSize / 2 + logoPad;
    return (
      Math.abs(cx - qrCenterX) <= half && Math.abs(cy - qrCenterY) <= half
    );
  };

  // Gradient / color definitions
  const dotStyle = gradientAttrs(`${idPrefix}-dot`, design.dotColor);
  const bgStyle = gradientAttrs(`${idPrefix}-bg`, design.bgColor);
  const borderStyle = gradientAttrs(
    `${idPrefix}-cborder`,
    design.cornerBorderColor
  );
  const centerStyle = gradientAttrs(
    `${idPrefix}-ccenter`,
    design.cornerCenterColor
  );

  // Build data module combined SVG path
  const dotPaths: string[] = [];
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!isDark(row, col)) continue;
      if (isFinderCell(row, col, count)) continue;
      if (inLogoCutout(row, col)) continue;

      const x = matrixOffset + col * moduleSize;
      const y = matrixOffsetY + row * moduleSize;
      dotPaths.push(
        buildDotModulePath(design.dotStyle, x, y, moduleSize, {
          top: !isFinderCell(row - 1, col, count) && isDark(row - 1, col),
          right: !isFinderCell(row, col + 1, count) && isDark(row, col + 1),
          bottom: !isFinderCell(row + 1, col, count) && isDark(row + 1, col),
          left: !isFinderCell(row, col - 1, count) && isDark(row, col - 1),
        })
      );
    }
  }

  // Finder eye positions (top-left, top-right, bottom-left)
  const finderOrigins = [
    { row: 0, col: 0 },
    { row: 0, col: count - 7 },
    { row: count - 7, col: 0 },
  ];

  const borderPaths = finderOrigins.map((origin) =>
    buildCornerBorderPath(
      design.cornerBorderStyle,
      matrixOffset + origin.col * moduleSize,
      matrixOffsetY + origin.row * moduleSize,
      moduleSize
    )
  );

  const centerPaths = finderOrigins.map((origin) =>
    buildCornerCenterPath(
      design.cornerCenterStyle,
      matrixOffset + (origin.col + 2) * moduleSize,
      matrixOffsetY + (origin.row + 2) * moduleSize,
      moduleSize
    )
  );

  // Centered logo SVG (uploaded data-URI image or preset vector badge)
  let logoMarkup = "";
  if (hasLogo) {
    const lx = qrCenterX - logoOuterSize / 2;
    const ly = qrCenterY - logoOuterSize / 2;
    const padColor = design.transparentBackground
      ? "#ffffff"
      : design.bgColor.color;
    const padRadius = logoOuterSize * 0.24;

    if (design.customLogoDataUrl) {
      const clipId = `${idPrefix}-logo-clip`;
      logoMarkup = `
        <defs>
          <clipPath id="${clipId}">
            <rect x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" width="${logoOuterSize.toFixed(2)}" height="${logoOuterSize.toFixed(2)}" rx="${(logoOuterSize * 0.18).toFixed(2)}"/>
          </clipPath>
        </defs>
        <rect x="${(lx - logoPad * 0.45).toFixed(2)}" y="${(ly - logoPad * 0.45).toFixed(2)}" width="${(logoOuterSize + logoPad * 0.9).toFixed(2)}" height="${(logoOuterSize + logoPad * 0.9).toFixed(2)}" rx="${padRadius.toFixed(2)}" fill="${padColor}"/>
        <image href="${escapeXml(design.customLogoDataUrl)}" x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" width="${logoOuterSize.toFixed(2)}" height="${logoOuterSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
      `;
    } else {
      logoMarkup = `
        <circle cx="${qrCenterX.toFixed(2)}" cy="${qrCenterY.toFixed(2)}" r="${(logoOuterSize / 2 + logoPad * 0.35).toFixed(2)}" fill="${padColor}"/>
        <svg x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" width="${logoOuterSize.toFixed(2)}" height="${logoOuterSize.toFixed(2)}" viewBox="0 0 100 100">
          ${renderLogoPresetSvg(design.logoPreset)}
        </svg>
      `;
    }
  }

  const qrBgRect = design.transparentBackground
    ? ""
    : `<rect x="${frameSpec.qrX}" y="${frameSpec.qrY}" width="${qrOuterSize}" height="${qrOuterSize}" rx="${design.frame === "none" ? 18 : 12}" fill="${bgStyle.fill}"/>`;

  const innerQrMarkup = `
    ${qrBgRect}
    <path d="${dotPaths.join(" ")}" fill="${dotStyle.fill}"/>
    <path d="${borderPaths.join(" ")}" fill="${borderStyle.fill}" fill-rule="evenodd"/>
    <path d="${centerPaths.join(" ")}" fill="${centerStyle.fill}"/>
    ${logoMarkup}
  `;

  const framedMarkup = frameSpec.wrap(
    innerQrMarkup,
    design.frameColor,
    design.frameText,
    design.transparentBackground ? null : bgStyle.fill,
    design.transparentBackground
  );

  // Optional restaurant name header & caption wrapper (outside the frame)
  const headerText = options?.showHeaderLabel
    ? (options.includeHeaderLabel ?? "").trim()
    : "";
  const captionText = options?.showHeaderLabel
    ? (options.subtitle ?? "").trim()
    : "";

  const extraTop = headerText ? 48 : 0;
  const extraBottom = captionText ? 36 : 0;
  const totalWidth = frameSpec.width;
  const totalHeight = frameSpec.height + extraTop + extraBottom;

  const headerColor = design.transparentBackground
    ? design.frameColor
    : design.dotColor.color;

  const defsMarkup = [dotStyle.def, bgStyle.def, borderStyle.def, centerStyle.def]
    .filter(Boolean)
    .join("\n    ");

  const bgCanvas = design.transparentBackground
    ? ""
    : `<rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" rx="28" fill="${design.frame === "none" ? bgStyle.fill : "#ffffff"}"/>`;

  const headerMarkup = headerText
    ? `<text x="${totalWidth / 2}" y="34" text-anchor="middle" fill="${headerColor}" font-family="Plus Jakarta Sans, Inter, system-ui, -apple-system, sans-serif" font-size="24" font-weight="800">${escapeXml(headerText)}</text>`
    : "";

  const captionMarkup = captionText
    ? `<text x="${totalWidth / 2}" y="${totalHeight - 16}" text-anchor="middle" fill="#57534e" font-family="Plus Jakarta Sans, Inter, system-ui, -apple-system, sans-serif" font-size="14" font-weight="600">${escapeXml(captionText)}</text>`
    : "";

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}" role="img" aria-label="${escapeXml(headerText || "Restaurant")} QR menu code">
  <defs>
    ${defsMarkup}
  </defs>
  ${bgCanvas}
  ${headerMarkup}
  <g transform="translate(0, ${extraTop})">
    ${framedMarkup}
  </g>
  ${captionMarkup}
</svg>`;

  return {
    svgMarkup,
    width: totalWidth,
    height: totalHeight,
    matrixSize: count,
  };
}

/**
 * Generates miniature SVG previews for UI selector tiles (dot styles, corners, frames).
 */
export function renderDotSampleSvg(style: QrDesignConfig["dotStyle"]): string {
  const sample = [
    [1, 0, 1, 1],
    [1, 1, 0, 1],
    [0, 1, 1, 0],
    [1, 0, 1, 1],
  ];
  const s = 10;
  const off = 4;
  const paths: string[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (!sample[r][c]) continue;
      paths.push(
        buildDotModulePath(style, off + c * s, off + r * s, s, {
          top: Boolean(sample[r - 1]?.[c]),
          right: Boolean(sample[r]?.[c + 1]),
          bottom: Boolean(sample[r + 1]?.[c]),
          left: Boolean(sample[r]?.[c - 1]),
        })
      );
    }
  }
  return `<svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true"><path d="${paths.join(" ")}" fill="currentColor"/></svg>`;
}

export function renderCornerBorderSampleSvg(
  style: QrDesignConfig["cornerBorderStyle"]
): string {
  const d = buildCornerBorderPath(style, 6, 6, 5.14);
  return `<svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true"><path d="${d}" fill="currentColor" fill-rule="evenodd"/></svg>`;
}

export function renderCornerCenterSampleSvg(
  style: QrDesignConfig["cornerCenterStyle"]
): string {
  const d = buildCornerCenterPath(style, 10.5, 10.5, 9);
  return `<svg viewBox="0 0 48 48" width="28" height="28" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`;
}

export function renderFrameSampleSvg(frame: QrDesignConfig["frame"]): string {
  const spec = getFrameSpec(frame);
  const miniQr = `<rect x="${spec.qrX}" y="${spec.qrY}" width="${spec.qrSize}" height="${spec.qrSize}" rx="10" fill="#cbd5e1" opacity="0.55"/>
    <rect x="${spec.qrX + 26}" y="${spec.qrY + 26}" width="54" height="54" rx="4" fill="#64748b"/>
    <rect x="${spec.qrX + spec.qrSize - 80}" y="${spec.qrY + 26}" width="54" height="54" rx="4" fill="#64748b"/>
    <rect x="${spec.qrX + 26}" y="${spec.qrY + spec.qrSize - 80}" width="54" height="54" rx="4" fill="#64748b"/>
    <rect x="${spec.qrX + 104}" y="${spec.qrY + 104}" width="64" height="64" rx="4" fill="#64748b" opacity="0.7"/>`;
  return `<svg viewBox="0 0 ${spec.width} ${spec.height}" width="44" height="48" aria-hidden="true">${spec.wrap(
    miniQr,
    "currentColor",
    "MENU",
    "#ffffff",
    false
  )}</svg>`;
}
