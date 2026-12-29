import { buildDriveViewUrl, extractDriveFileId } from "./drive";
import {
  normalizeHeaderIcon,
  validateHeaderLogoInput,
} from "./header-logo";
import type { SaveMenuInput } from "./menu-store";
import { normalizeQrDesign } from "./qr-design";
import {
  clampQrSize,
  DEFAULT_QR_BG_COLOR,
  DEFAULT_QR_COLOR,
  DEFAULT_SUBTITLE,
  normalizeHexColor,
  normalizeSlug,
  SUBTITLE_MAX_LENGTH,
  validateRestaurantName,
  validateSlug,
} from "./validation";

export function parseMenuPayload(
  body: Record<string, unknown>,
  slugOverride?: string
): { ok: true; input: SaveMenuInput } | { ok: false; error: string; field: string } {
  const restaurantName =
    typeof body.restaurantName === "string" ? body.restaurantName.trim() : "";
  const slug = slugOverride
    ? normalizeSlug(slugOverride)
    : typeof body.slug === "string"
      ? normalizeSlug(body.slug)
      : "";
  const rawDriveInput =
    typeof body.driveInput === "string"
      ? body.driveInput
      : typeof body.driveUrl === "string"
        ? body.driveUrl
        : typeof body.driveFileId === "string"
          ? body.driveFileId
          : "";

  const nameError = validateRestaurantName(restaurantName);
  if (nameError) {
    return { ok: false, error: nameError, field: "restaurantName" };
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return { ok: false, error: slugError, field: "slug" };
  }

  const driveFileId = extractDriveFileId(rawDriveInput);
  if (!driveFileId) {
    return {
      ok: false,
      error:
        "Could not extract a Google Drive file ID. Paste a /file/d/<ID>/view share link or the raw file ID.",
      field: "driveInput",
    };
  }

  const qrColor = normalizeHexColor(body.qrColor, DEFAULT_QR_COLOR);
  const qrBgColor = normalizeHexColor(body.qrBgColor, DEFAULT_QR_BG_COLOR);
  const qrSize = clampQrSize(body.qrSize);
  const showLabel = typeof body.showLabel === "boolean" ? body.showLabel : true;
  const subtitle =
    typeof body.subtitle === "string"
      ? body.subtitle.trim().slice(0, SUBTITLE_MAX_LENGTH)
      : DEFAULT_SUBTITLE;
  const qrDesign = normalizeQrDesign(body.qrDesign, { qrColor, qrBgColor });
  const headerIcon = normalizeHeaderIcon(body.headerIcon);
  const headerLogoCheck = validateHeaderLogoInput(body.headerLogo);
  if (!headerLogoCheck.ok) {
    return { ok: false, error: headerLogoCheck.error, field: "headerLogo" };
  }

  return {
    ok: true,
    input: {
      slug,
      restaurantName,
      driveFileId,
      driveUrl: buildDriveViewUrl(driveFileId),
      qrColor: qrDesign.dotColor.color,
      qrBgColor: qrDesign.bgColor.color,
      qrSize,
      showLabel,
      subtitle,
      qrDesign,
      headerIcon,
      headerLogo: headerLogoCheck.value,
    },
  };
}
