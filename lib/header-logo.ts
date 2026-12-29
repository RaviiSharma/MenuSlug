import { normalizeCustomLogoDataUrl } from "./qr-design";

export const MENU_HEADER_ICON_IDS = [
  "utensils",
  "coffee",
  "pizza",
  "flame",
  "cake",
  "wine",
  "leaf",
  "store",
  "chef-hat",
  "soup",
] as const;

export type MenuHeaderIconId = (typeof MENU_HEADER_ICON_IDS)[number];

export const DEFAULT_HEADER_ICON: MenuHeaderIconId = "utensils";
export const MAX_HEADER_LOGO_URL_LENGTH = 2048;

export const MENU_HEADER_ICON_OPTIONS: readonly {
  id: MenuHeaderIconId;
  label: string;
}[] = [
  { id: "utensils", label: "Dining" },
  { id: "coffee", label: "Cafe" },
  { id: "pizza", label: "Pizza" },
  { id: "flame", label: "Grill" },
  { id: "cake", label: "Bakery" },
  { id: "wine", label: "Bar" },
  { id: "leaf", label: "Vegan" },
  { id: "store", label: "Bistro" },
  { id: "chef-hat", label: "Chef" },
  { id: "soup", label: "Kitchen" },
];

export function normalizeHeaderIcon(value: unknown): MenuHeaderIconId {
  if (
    typeof value === "string" &&
    (MENU_HEADER_ICON_IDS as readonly string[]).includes(value)
  ) {
    return value as MenuHeaderIconId;
  }
  return DEFAULT_HEADER_ICON;
}

export function isHeaderLogoDataUrl(value: string): boolean {
  return value.toLowerCase().startsWith("data:image/");
}

export function isSafeHttpsLogoUrl(value: string): boolean {
  if (value.length > MAX_HEADER_LOGO_URL_LENGTH) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates an optional restaurant header logo.
 * Allows either a verified PNG/JPEG/WEBP base64 data URI OR a safe HTTPS URL.
 */
export function validateHeaderLogoInput(
  raw: unknown
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: null };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Header logo must be an image URL or uploaded image." };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }

  if (isHeaderLogoDataUrl(trimmed)) {
    const verified = normalizeCustomLogoDataUrl(trimmed);
    if (!verified) {
      return {
        ok: false,
        error: "Uploaded logo must be a valid PNG, JPEG, or WebP image (max 2 MB).",
      };
    }
    return { ok: true, value: verified };
  }

  if (!isSafeHttpsLogoUrl(trimmed)) {
    return {
      ok: false,
      error: "Enter a valid https:// image URL or upload a PNG/JPEG/WebP image.",
    };
  }

  return { ok: true, value: trimmed };
}

/**
 * Permissive normalizer for hydrating stored records (falls back cleanly to null).
 */
export function normalizeHeaderLogo(value: unknown): string | null {
  const checked = validateHeaderLogoInput(value);
  return checked.ok ? checked.value : null;
}
