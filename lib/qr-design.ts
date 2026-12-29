import {
  FRAME_TEXT_MAX_LENGTH,
  normalizeHexColor,
} from "./validation";

export type QrEccLevel = "L" | "M" | "Q" | "H";

export type QrDotStyle =
  | "square"
  | "rounded"
  | "extra-rounded"
  | "dots"
  | "classy"
  | "horizontal-bars"
  | "vertical-bars"
  | "diamond"
  | "star"
  | "sparkle"
  | "plus"
  | "cross"
  | "heart";

export type QrCornerBorderStyle =
  | "square"
  | "circle"
  | "rounded"
  | "extra-rounded"
  | "leaf"
  | "leaf-alt"
  | "teardrop"
  | "cut"
  | "shield"
  | "frame-dot";

export type QrCornerCenterStyle =
  | "square"
  | "circle"
  | "rounded"
  | "diamond"
  | "star"
  | "heart"
  | "plus"
  | "clover"
  | "leaf"
  | "burst";

export type QrFrameId =
  | "none"
  | "classic-card"
  | "top-banner"
  | "ribbon-banner"
  | "ticket"
  | "cloche-tray"
  | "coffee-cup"
  | "chef-hat"
  | "soda-cup"
  | "takeaway-bag"
  | "beer-mug"
  | "delivery-scooter"
  | "envelope"
  | "phone-screen";

export type QrLogoPresetId =
  | "none"
  | "utensils"
  | "cloche"
  | "coffee"
  | "scan-red"
  | "scan-teal"
  | "link"
  | "location"
  | "wifi"
  | "chat"
  | "mail"
  | "menu-badge";

export type GradientType = "linear" | "radial";

export interface GradientConfig {
  enabled: boolean;
  type: GradientType;
  startColor: string;
  endColor: string;
  rotation: number; // degrees, 0-360
}

export interface ColorStyle {
  color: string;
  gradient: GradientConfig;
}

export interface QrDesignConfig {
  frame: QrFrameId;
  frameColor: string;
  frameText: string;
  dotStyle: QrDotStyle;
  dotColor: ColorStyle;
  bgColor: ColorStyle;
  transparentBackground: boolean;
  cornerBorderStyle: QrCornerBorderStyle;
  cornerCenterStyle: QrCornerCenterStyle;
  cornerBorderColor: ColorStyle;
  cornerCenterColor: ColorStyle;
  eccLevel: QrEccLevel;
  logoPreset: QrLogoPresetId;
  customLogoDataUrl: string | null;
}

export interface QrTemplate {
  id: string;
  name: string;
  description: string;
  isBuiltIn?: boolean;
  design: QrDesignConfig;
}

const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/i;
const MAX_LOGO_DATA_URL_LENGTH = 3_000_000; // ~2MB binary image base64-encoded

function decodeBase64Header(base64Payload: string, byteCount = 16): number[] | null {
  try {
    const sliceLen = Math.ceil(byteCount / 3) * 4;
    const chunk = base64Payload.slice(0, sliceLen);
    const binary =
      typeof atob === "function"
        ? atob(chunk)
        : Buffer.from(chunk, "base64").toString("binary");
    return Array.from(binary, (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}

/**
 * Verifies real binary magic bytes so spoofed HTML/SVG payloads disguised as
 * data:image/png;base64,... are strictly rejected.
 */
function hasValidImageMagicBytes(mimeSubtype: string, base64Payload: string): boolean {
  const bytes = decodeBase64Header(base64Payload, 16);
  if (!bytes || bytes.length < 4) return false;

  const subtype = mimeSubtype.toLowerCase();
  if (subtype === "png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (subtype === "jpeg" || subtype === "jpg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (subtype === "webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50 // P
    );
  }
  return false;
}

export const FRAME_OPTIONS: { id: QrFrameId; label: string }[] = [
  { id: "none", label: "No frame" },
  { id: "classic-card", label: "Card" },
  { id: "top-banner", label: "Top tag" },
  { id: "ribbon-banner", label: "Ribbon" },
  { id: "ticket", label: "Ticket" },
  { id: "cloche-tray", label: "Platter" },
  { id: "coffee-cup", label: "Coffee" },
  { id: "chef-hat", label: "Chef hat" },
  { id: "soda-cup", label: "Drink" },
  { id: "takeaway-bag", label: "Takeout" },
  { id: "beer-mug", label: "Brew" },
  { id: "delivery-scooter", label: "Delivery" },
  { id: "envelope", label: "Letter" },
  { id: "phone-screen", label: "Screen" },
];

export const DOT_STYLE_OPTIONS: { id: QrDotStyle; label: string }[] = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "extra-rounded", label: "Soft" },
  { id: "dots", label: "Dots" },
  { id: "classy", label: "Classy" },
  { id: "horizontal-bars", label: "H-Bars" },
  { id: "vertical-bars", label: "V-Bars" },
  { id: "diamond", label: "Diamond" },
  { id: "star", label: "Star" },
  { id: "sparkle", label: "Sparkle" },
  { id: "plus", label: "Plus" },
  { id: "cross", label: "Cross" },
  { id: "heart", label: "Heart" },
];

export const CORNER_BORDER_OPTIONS: {
  id: QrCornerBorderStyle;
  label: string;
}[] = [
  { id: "square", label: "Square" },
  { id: "circle", label: "Circle" },
  { id: "rounded", label: "Rounded" },
  { id: "extra-rounded", label: "Soft" },
  { id: "leaf", label: "Leaf" },
  { id: "leaf-alt", label: "Petal" },
  { id: "teardrop", label: "Drop" },
  { id: "cut", label: "Cut" },
  { id: "shield", label: "Shield" },
  { id: "frame-dot", label: "Chamfer" },
];

export const CORNER_CENTER_OPTIONS: {
  id: QrCornerCenterStyle;
  label: string;
}[] = [
  { id: "square", label: "Square" },
  { id: "circle", label: "Circle" },
  { id: "rounded", label: "Rounded" },
  { id: "diamond", label: "Diamond" },
  { id: "star", label: "Star" },
  { id: "heart", label: "Heart" },
  { id: "plus", label: "Plus" },
  { id: "clover", label: "Clover" },
  { id: "leaf", label: "Leaf" },
  { id: "burst", label: "Burst" },
];

export const ECC_LEVEL_OPTIONS: {
  id: QrEccLevel;
  label: string;
  recovery: string;
  hint: string;
}[] = [
  { id: "Q", label: "Level Q", recovery: "25%", hint: "Best with logos" },
  { id: "H", label: "Level H", recovery: "30%", hint: "Max durability" },
  { id: "M", label: "Level M", recovery: "15%", hint: "Balanced" },
  { id: "L", label: "Level L", recovery: "7%", hint: "Smallest grid" },
];

export const LOGO_PRESET_OPTIONS: {
  id: QrLogoPresetId;
  label: string;
  accent: string;
}[] = [
  { id: "none", label: "None", accent: "#a8a29e" },
  { id: "utensils", label: "Dining", accent: "#5b21b6" },
  { id: "cloche", label: "Cloche", accent: "#16a34a" },
  { id: "coffee", label: "Cafe", accent: "#92400e" },
  { id: "scan-red", label: "Scan Me", accent: "#dc2626" },
  { id: "scan-teal", label: "Scan Teal", accent: "#0d9488" },
  { id: "link", label: "Link", accent: "#7c3aed" },
  { id: "location", label: "Location", accent: "#ef4444" },
  { id: "wifi", label: "Wi-Fi", accent: "#0891b2" },
  { id: "chat", label: "Chat", accent: "#22c55e" },
  { id: "mail", label: "Email", accent: "#ca8a04" },
  { id: "menu-badge", label: "Menu", accent: "#2563eb" },
];

export const DEFAULT_QR_DESIGN: QrDesignConfig = {
  frame: "classic-card",
  frameColor: "#1c1917",
  frameText: "Scan for menu",
  dotStyle: "rounded",
  dotColor: {
    color: "#1c1917",
    gradient: {
      enabled: false,
      type: "linear",
      startColor: "#1c1917",
      endColor: "#b45309",
      rotation: 45,
    },
  },
  bgColor: {
    color: "#ffffff",
    gradient: {
      enabled: false,
      type: "linear",
      startColor: "#ffffff",
      endColor: "#fef3c7",
      rotation: 135,
    },
  },
  transparentBackground: false,
  cornerBorderStyle: "rounded",
  cornerCenterStyle: "rounded",
  cornerBorderColor: {
    color: "#1c1917",
    gradient: {
      enabled: false,
      type: "linear",
      startColor: "#1c1917",
      endColor: "#9a3412",
      rotation: 45,
    },
  },
  cornerCenterColor: {
    color: "#b45309",
    gradient: {
      enabled: false,
      type: "linear",
      startColor: "#b45309",
      endColor: "#d97706",
      rotation: 45,
    },
  },
  eccLevel: "Q",
  logoPreset: "none",
  customLogoDataUrl: null,
};

export const BUILT_IN_TEMPLATES: QrTemplate[] = [
  {
    id: "tpl-royal-spice",
    name: "Royal Saffron",
    description: "Warm platter frame with terracotta eyes",
    isBuiltIn: true,
    design: {
      ...DEFAULT_QR_DESIGN,
      frame: "cloche-tray",
      frameColor: "#9a3412",
      frameText: "SCAN MENU",
      dotStyle: "rounded",
      dotColor: {
        color: "#1c1917",
        gradient: {
          enabled: true,
          type: "linear",
          startColor: "#451a03",
          endColor: "#9a3412",
          rotation: 135,
        },
      },
      cornerBorderStyle: "leaf",
      cornerCenterStyle: "circle",
      cornerBorderColor: {
        color: "#9a3412",
        gradient: { ...DEFAULT_QR_DESIGN.cornerBorderColor.gradient },
      },
      cornerCenterColor: {
        color: "#d97706",
        gradient: { ...DEFAULT_QR_DESIGN.cornerCenterColor.gradient },
      },
      eccLevel: "Q",
      logoPreset: "utensils",
      customLogoDataUrl: null,
    },
  },
  {
    id: "tpl-morning-cafe",
    name: "Cafe Morning",
    description: "Steaming coffee cup with soft dots",
    isBuiltIn: true,
    design: {
      ...DEFAULT_QR_DESIGN,
      frame: "coffee-cup",
      frameColor: "#78350f",
      frameText: "OUR MENU",
      dotStyle: "dots",
      dotColor: {
        color: "#451a03",
        gradient: { ...DEFAULT_QR_DESIGN.dotColor.gradient },
      },
      bgColor: {
        color: "#fffbeb",
        gradient: { ...DEFAULT_QR_DESIGN.bgColor.gradient },
      },
      cornerBorderStyle: "circle",
      cornerCenterStyle: "circle",
      cornerBorderColor: {
        color: "#78350f",
        gradient: { ...DEFAULT_QR_DESIGN.cornerBorderColor.gradient },
      },
      cornerCenterColor: {
        color: "#b45309",
        gradient: { ...DEFAULT_QR_DESIGN.cornerCenterColor.gradient },
      },
      eccLevel: "Q",
      logoPreset: "coffee",
      customLogoDataUrl: null,
    },
  },
  {
    id: "tpl-bistro-minimal",
    name: "Bistro Classic",
    description: "Ultra-clean high contrast card",
    isBuiltIn: true,
    design: {
      ...DEFAULT_QR_DESIGN,
      frame: "classic-card",
      frameColor: "#1c1917",
      frameText: "Scan for menu",
      dotStyle: "square",
      dotColor: {
        color: "#111827",
        gradient: { ...DEFAULT_QR_DESIGN.dotColor.gradient },
      },
      bgColor: {
        color: "#ffffff",
        gradient: { ...DEFAULT_QR_DESIGN.bgColor.gradient },
      },
      cornerBorderStyle: "square",
      cornerCenterStyle: "square",
      cornerBorderColor: {
        color: "#111827",
        gradient: { ...DEFAULT_QR_DESIGN.cornerBorderColor.gradient },
      },
      cornerCenterColor: {
        color: "#111827",
        gradient: { ...DEFAULT_QR_DESIGN.cornerCenterColor.gradient },
      },
      eccLevel: "M",
      logoPreset: "none",
      customLogoDataUrl: null,
    },
  },
  {
    id: "tpl-takeout-express",
    name: "Takeout Bag",
    description: "Emerald takeout frame for quick counters",
    isBuiltIn: true,
    design: {
      ...DEFAULT_QR_DESIGN,
      frame: "takeaway-bag",
      frameColor: "#14532d",
      frameText: "ORDER MENU",
      dotStyle: "extra-rounded",
      dotColor: {
        color: "#14532d",
        gradient: {
          enabled: true,
          type: "linear",
          startColor: "#14532d",
          endColor: "#0f766e",
          rotation: 45,
        },
      },
      cornerBorderStyle: "extra-rounded",
      cornerCenterStyle: "rounded",
      cornerBorderColor: {
        color: "#14532d",
        gradient: { ...DEFAULT_QR_DESIGN.cornerBorderColor.gradient },
      },
      cornerCenterColor: {
        color: "#0d9488",
        gradient: { ...DEFAULT_QR_DESIGN.cornerCenterColor.gradient },
      },
      eccLevel: "Q",
      logoPreset: "cloche",
      customLogoDataUrl: null,
    },
  },
  {
    id: "tpl-chefs-table",
    name: "Chef's Table",
    description: "Refined chef hat frame with vertical bars",
    isBuiltIn: true,
    design: {
      ...DEFAULT_QR_DESIGN,
      frame: "chef-hat",
      frameColor: "#1e3a5f",
      frameText: "TASTING MENU",
      dotStyle: "vertical-bars",
      dotColor: {
        color: "#1e3a5f",
        gradient: { ...DEFAULT_QR_DESIGN.dotColor.gradient },
      },
      cornerBorderStyle: "teardrop",
      cornerCenterStyle: "diamond",
      cornerBorderColor: {
        color: "#1e3a5f",
        gradient: { ...DEFAULT_QR_DESIGN.cornerBorderColor.gradient },
      },
      cornerCenterColor: {
        color: "#2563eb",
        gradient: { ...DEFAULT_QR_DESIGN.cornerCenterColor.gradient },
      },
      eccLevel: "Q",
      logoPreset: "scan-teal",
      customLogoDataUrl: null,
    },
  },
  {
    id: "tpl-ribbon-evening",
    name: "Evening Ribbon",
    description: "Inverted dark card with golden gradient",
    isBuiltIn: true,
    design: {
      ...DEFAULT_QR_DESIGN,
      frame: "ribbon-banner",
      frameColor: "#581c87",
      frameText: "DINNER MENU",
      dotStyle: "diamond",
      dotColor: {
        color: "#fef3c7",
        gradient: {
          enabled: true,
          type: "linear",
          startColor: "#fde68a",
          endColor: "#f59e0b",
          rotation: 90,
        },
      },
      bgColor: {
        color: "#1c1917",
        gradient: {
          enabled: true,
          type: "radial",
          startColor: "#292524",
          endColor: "#0c0a09",
          rotation: 0,
        },
      },
      cornerBorderStyle: "cut",
      cornerCenterStyle: "star",
      cornerBorderColor: {
        color: "#fbbf24",
        gradient: { ...DEFAULT_QR_DESIGN.cornerBorderColor.gradient },
      },
      cornerCenterColor: {
        color: "#fde68a",
        gradient: { ...DEFAULT_QR_DESIGN.cornerCenterColor.gradient },
      },
      eccLevel: "H",
      logoPreset: "none",
      customLogoDataUrl: null,
    },
  },
];

function normalizeColorStyle(raw: unknown, fallback: ColorStyle): ColorStyle {
  if (!raw || typeof raw !== "object") return { ...fallback, gradient: { ...fallback.gradient } };
  const obj = raw as Record<string, unknown>;
  const rawGrad = (obj.gradient && typeof obj.gradient === "object"
    ? obj.gradient
    : {}) as Record<string, unknown>;

  const rot = Number(rawGrad.rotation);
  return {
    color: normalizeHexColor(obj.color, fallback.color),
    gradient: {
      enabled:
        typeof rawGrad.enabled === "boolean"
          ? rawGrad.enabled
          : fallback.gradient.enabled,
      type:
        rawGrad.type === "radial" || rawGrad.type === "linear"
          ? rawGrad.type
          : fallback.gradient.type,
      startColor: normalizeHexColor(rawGrad.startColor, fallback.gradient.startColor),
      endColor: normalizeHexColor(rawGrad.endColor, fallback.gradient.endColor),
      rotation: Number.isFinite(rot) ? ((rot % 360) + 360) % 360 : fallback.gradient.rotation,
    },
  };
}

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly { id: T }[],
  fallback: T
): T {
  if (typeof value === "string" && allowed.some((opt) => opt.id === value)) {
    return value as T;
  }
  return fallback;
}

export function normalizeCustomLogoDataUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_LOGO_DATA_URL_LENGTH) return null;
  const match = SAFE_DATA_IMAGE_REGEX.exec(trimmed);
  if (!match?.[1] || !match[2]) return null;
  return hasValidImageMagicBytes(match[1], match[2]) ? trimmed : null;
}

/**
 * Safely normalizes any partial/legacy QR design payload into a complete QrDesignConfig.
 */
export function normalizeQrDesign(
  raw: unknown,
  legacy?: { qrColor?: string; qrBgColor?: string }
): QrDesignConfig {
  const baseDotColor = normalizeHexColor(legacy?.qrColor, DEFAULT_QR_DESIGN.dotColor.color);
  const baseBgColor = normalizeHexColor(legacy?.qrBgColor, DEFAULT_QR_DESIGN.bgColor.color);

  const fallback: QrDesignConfig = {
    ...DEFAULT_QR_DESIGN,
    frameColor: legacy?.qrColor ? baseDotColor : DEFAULT_QR_DESIGN.frameColor,
    dotColor: {
      color: baseDotColor,
      gradient: { ...DEFAULT_QR_DESIGN.dotColor.gradient, startColor: baseDotColor },
    },
    bgColor: {
      color: baseBgColor,
      gradient: { ...DEFAULT_QR_DESIGN.bgColor.gradient, startColor: baseBgColor },
    },
    cornerBorderColor: {
      color: legacy?.qrColor ? baseDotColor : DEFAULT_QR_DESIGN.cornerBorderColor.color,
      gradient: {
        ...DEFAULT_QR_DESIGN.cornerBorderColor.gradient,
        startColor: legacy?.qrColor ? baseDotColor : DEFAULT_QR_DESIGN.cornerBorderColor.gradient.startColor,
      },
    },
    cornerCenterColor: {
      color: legacy?.qrColor ? baseDotColor : DEFAULT_QR_DESIGN.cornerCenterColor.color,
      gradient: {
        ...DEFAULT_QR_DESIGN.cornerCenterColor.gradient,
        startColor: legacy?.qrColor ? baseDotColor : DEFAULT_QR_DESIGN.cornerCenterColor.gradient.startColor,
      },
    },
  };

  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;

  return {
    frame: pickEnum(obj.frame, FRAME_OPTIONS, fallback.frame),
    frameColor: normalizeHexColor(obj.frameColor, fallback.frameColor),
    frameText:
      typeof obj.frameText === "string"
        ? obj.frameText.trim().slice(0, FRAME_TEXT_MAX_LENGTH)
        : fallback.frameText,
    dotStyle: pickEnum(obj.dotStyle, DOT_STYLE_OPTIONS, fallback.dotStyle),
    dotColor: normalizeColorStyle(obj.dotColor, fallback.dotColor),
    bgColor: normalizeColorStyle(obj.bgColor, fallback.bgColor),
    transparentBackground:
      typeof obj.transparentBackground === "boolean"
        ? obj.transparentBackground
        : fallback.transparentBackground,
    cornerBorderStyle: pickEnum(
      obj.cornerBorderStyle,
      CORNER_BORDER_OPTIONS,
      fallback.cornerBorderStyle
    ),
    cornerCenterStyle: pickEnum(
      obj.cornerCenterStyle,
      CORNER_CENTER_OPTIONS,
      fallback.cornerCenterStyle
    ),
    cornerBorderColor: normalizeColorStyle(
      obj.cornerBorderColor,
      fallback.cornerBorderColor
    ),
    cornerCenterColor: normalizeColorStyle(
      obj.cornerCenterColor,
      fallback.cornerCenterColor
    ),
    eccLevel: pickEnum(obj.eccLevel, ECC_LEVEL_OPTIONS, fallback.eccLevel),
    logoPreset: pickEnum(obj.logoPreset, LOGO_PRESET_OPTIONS, fallback.logoPreset),
    customLogoDataUrl: normalizeCustomLogoDataUrl(obj.customLogoDataUrl),
  };
}
