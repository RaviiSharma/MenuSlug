import {
  getClientIp,
  jsonError,
  jsonSuccess,
  verifySameOrigin,
} from "@/lib/api-utils";
import { buildDrivePreviewUrl, buildDriveViewUrl } from "@/lib/drive";
import { deleteMenuBySlug, getMenuBySlug } from "@/lib/menu-store";
import { checkRateLimit } from "@/lib/rate-limit";
import { normalizeSlug, validateSlug } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { slug: rawSlug } = await context.params;
  const slug = normalizeSlug(rawSlug);

  const slugError = validateSlug(slug);
  if (slugError) {
    return jsonError(slugError, 400);
  }

  try {
    const menu = await getMenuBySlug(slug);
    if (!menu) {
      return jsonError(`No menu found for slug "${slug}".`, 404);
    }

    return jsonSuccess({
      menu,
      embedUrl: buildDrivePreviewUrl(menu.driveFileId),
      viewUrl: buildDriveViewUrl(menu.driveFileId),
    });
  } catch (error) {
    console.error(`GET /api/menus/${slug} failed:`, error);
    return jsonError("Unable to look up menu.", 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }

  const rateLimit = checkRateLimit(
    `menus-write:${getClientIp(request)}`,
    40,
    60_000
  );
  if (!rateLimit.allowed) {
    return jsonError(
      "Too many requests. Please wait a moment and try again.",
      429,
      undefined,
      { "Retry-After": String(rateLimit.retryAfterSeconds) }
    );
  }

  const { slug: rawSlug } = await context.params;
  const slug = normalizeSlug(rawSlug);

  const slugError = validateSlug(slug);
  if (slugError) {
    return jsonError(slugError, 400);
  }

  try {
    const deleted = await deleteMenuBySlug(slug);
    if (!deleted) {
      return jsonError(`No menu found for slug "${slug}".`, 404);
    }

    return jsonSuccess({ deleted: true, slug });
  } catch (error) {
    console.error(`DELETE /api/menus/${slug} failed:`, error);
    return jsonError("Unable to delete menu.", 500);
  }
}
