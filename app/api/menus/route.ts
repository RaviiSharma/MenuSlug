import {
  getClientIp,
  jsonError,
  jsonSuccess,
  parseJsonBodyWithLimit,
  verifySameOrigin,
} from "@/lib/api-utils";
import {
  buildDrivePreviewUrl,
  buildDriveViewUrl,
  extractDriveFileId,
} from "@/lib/drive";
import { getMenuBySlug, listMenus, saveMenu } from "@/lib/menu-store";
import { normalizeQrDesign } from "@/lib/qr-design";
import { checkRateLimit } from "@/lib/rate-limit";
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
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slugParam = searchParams.get("slug");

  try {
    if (slugParam !== null) {
      const slug = normalizeSlug(slugParam);
      const slugError = validateSlug(slug);
      if (slugError) {
        return jsonError(slugError, 400);
      }

      const menu = await getMenuBySlug(slug);
      if (!menu) {
        return jsonError(`No menu found for slug "${slug}".`, 404);
      }

      return jsonSuccess({
        menu,
        embedUrl: buildDrivePreviewUrl(menu.driveFileId),
        viewUrl: buildDriveViewUrl(menu.driveFileId),
      });
    }

    const menus = await listMenus();
    return jsonSuccess({ menus });
  } catch (error) {
    console.error("GET /api/menus failed:", error);
    return jsonError("Unable to load saved menus.", 500);
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }

  const rateLimit = checkRateLimit(`menus-write:${getClientIp(request)}`, 40, 60_000);
  if (!rateLimit.allowed) {
    return jsonError(
      "Too many requests. Please wait a moment and try again.",
      429,
      undefined,
      { "Retry-After": String(rateLimit.retryAfterSeconds) }
    );
  }

  const parsedBody = await parseJsonBodyWithLimit(request);
  if (!parsedBody.ok) {
    return jsonError(parsedBody.error, parsedBody.status);
  }

  const body = parsedBody.data;
  const restaurantName =
    typeof body.restaurantName === "string" ? body.restaurantName.trim() : "";
  const slug = typeof body.slug === "string" ? normalizeSlug(body.slug) : "";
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
    return jsonError(nameError, 400, { field: "restaurantName" });
  }

  const slugError = validateSlug(slug);
  if (slugError) {
    return jsonError(slugError, 400, { field: "slug" });
  }

  const driveFileId = extractDriveFileId(rawDriveInput);
  if (!driveFileId) {
    return jsonError(
      "Could not extract a Google Drive file ID. Paste a /file/d/<ID>/view share link or the raw file ID.",
      400,
      { field: "driveInput" }
    );
  }

  const qrColor = normalizeHexColor(body.qrColor, DEFAULT_QR_COLOR);
  const qrBgColor = normalizeHexColor(body.qrBgColor, DEFAULT_QR_BG_COLOR);
  const qrSize = clampQrSize(body.qrSize);
  const showLabel =
    typeof body.showLabel === "boolean" ? body.showLabel : true;
  const subtitle =
    typeof body.subtitle === "string"
      ? body.subtitle.trim().slice(0, SUBTITLE_MAX_LENGTH)
      : DEFAULT_SUBTITLE;
  const qrDesign = normalizeQrDesign(body.qrDesign, { qrColor, qrBgColor });

  try {
    const { menu, created } = await saveMenu({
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
    });

    return jsonSuccess(
      {
        menu,
        created,
        menuPath: `/menu/${menu.slug}`,
        embedUrl: buildDrivePreviewUrl(menu.driveFileId),
        viewUrl: buildDriveViewUrl(menu.driveFileId),
      },
      created ? 201 : 200
    );
  } catch (error) {
    console.error("POST /api/menus failed:", error);
    return jsonError("Unable to save menu right now. Please try again.", 500);
  }
}
