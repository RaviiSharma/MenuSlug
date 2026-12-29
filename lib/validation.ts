export const SLUG_MIN_LENGTH = 2;
export const SLUG_MAX_LENGTH = 64;
export const RESTAURANT_NAME_MAX_LENGTH = 80;
export const SUBTITLE_MAX_LENGTH = 60;
export const FRAME_TEXT_MAX_LENGTH = 28;
export const TEMPLATE_NAME_MAX_LENGTH = 40;
export const MIN_QR_SIZE = 140;
export const MAX_QR_SIZE = 420;
export const DEFAULT_QR_SIZE = 240;

// Warm editorial ivory & espresso-amber palette defaults
export const DEFAULT_QR_COLOR = "#1c1917";
export const DEFAULT_QR_BG_COLOR = "#ffffff";
export const DEFAULT_SUBTITLE = "Scan to view our latest menu";
export const EXAMPLE_DRIVE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const RESERVED_SLUGS = new Set([
  "api",
  "admin",
  "menu",
  "static",
  "public",
  "health",
  "login",
  "logout",
  "robots",
  "sitemap",
  "favicon",
  "__proto__",
  "constructor",
  "prototype",
  "tostring",
  "valueof",
]);

/**
 * Converts a restaurant name into a clean URL-safe slug.
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");
}

export function normalizeSlug(rawSlug: string): string {
  return rawSlug.trim().toLowerCase();
}

export function validateSlug(rawSlug: string): string | null {
  const slug = normalizeSlug(rawSlug);
  if (!slug) return "Enter a URL slug (for example: royal-spice).";
  if (slug.length < SLUG_MIN_LENGTH) {
    return `URL slug must be at least ${SLUG_MIN_LENGTH} characters.`;
  }
  if (slug.length > SLUG_MAX_LENGTH) {
    return `URL slug must be ${SLUG_MAX_LENGTH} characters or fewer.`;
  }
  if (!SLUG_REGEX.test(slug)) {
    return "Use only lowercase letters, numbers, and single hyphens between words.";
  }
  if (RESERVED_SLUGS.has(slug)) {
    return `"${slug}" is a reserved URL name. Choose a different slug.`;
  }
  return null;
}

export function validateRestaurantName(rawName: string): string | null {
  const name = rawName.trim();
  if (!name) return "Enter your restaurant name.";
  if (name.length > RESTAURANT_NAME_MAX_LENGTH) {
    return `Restaurant name must be ${RESTAURANT_NAME_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === "string" && HEX_COLOR_REGEX.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  return fallback;
}

export function clampQrSize(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_QR_SIZE;
  return Math.min(MAX_QR_SIZE, Math.max(MIN_QR_SIZE, Math.round(parsed)));
}

/**
 * Computes WCAG relative luminance contrast ratio between two 6-digit hex colors.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const lum = (hex: string): number => {
    const clean = hex.replace("#", "");
    const channels = [0, 2, 4].map((offset) => {
      const srgb = parseInt(clean.slice(offset, offset + 2), 16) / 255;
      return srgb <= 0.03928
        ? srgb / 12.92
        : Math.pow((srgb + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };

  if (!HEX_COLOR_REGEX.test(hexA) || !HEX_COLOR_REGEX.test(hexB)) return 21;
  const l1 = lum(hexA);
  const l2 = lum(hexB);
  const brightest = Math.max(l1, l2);
  const darkest = Math.min(l1, l2);
  return (brightest + 0.05) / (darkest + 0.05);
}

/**
 * Picks crisp dark or white text color to maintain readable contrast on a hex surface.
 */
export function getContrastingTextColor(hex: string): string {
  const clean = hex.replace("#", "");
  if (!HEX_COLOR_REGEX.test(hex)) return "#ffffff";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 158 ? "#1c1917" : "#ffffff";
}

/**
 * Safely constructs an origin string from forwarded/host headers (preventing header injection).
 */
export function resolveSafeOrigin(
  hostHeader: string | null,
  protoHeader: string | null
): string {
  const rawHost = (hostHeader ?? "localhost:3000").split(",")[0]?.trim() ?? "localhost:3000";
  const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost)
    ? rawHost
    : "localhost:3000";
  const rawProto = (protoHeader ?? "").split(",")[0]?.trim().toLowerCase();
  const isLocal =
    safeHost.startsWith("localhost") || safeHost.startsWith("127.0.0.1");
  const safeProto =
    rawProto === "http" || rawProto === "https"
      ? rawProto
      : isLocal
        ? "http"
        : "https";
  return `${safeProto}://${safeHost}`;
}

/**
 * Resolves the canonical live origin encoded into downloaded QR codes.
 * Honors NEXT_PUBLIC_APP_URL when set so even Vercel preview builds encode your permanent domain.
 */
export function resolveCanonicalOrigin(
  hostHeader: string | null,
  protoHeader: string | null
): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to safe header-based origin
    }
  }
  return resolveSafeOrigin(hostHeader, protoHeader);
}
