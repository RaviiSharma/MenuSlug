import {
  getClientIp,
  jsonError,
  jsonSuccess,
  parseJsonBodyWithLimit,
  verifySameOrigin,
} from "@/lib/api-utils";
import { isRequestAuthenticated } from "@/lib/auth";
import {
  DatabaseUnavailableError,
  DuplicateSlugError,
} from "@/lib/db/mongodb";
import { buildDrivePreviewUrl, buildDriveViewUrl } from "@/lib/drive";
import { parseMenuPayload } from "@/lib/menu-payload";
import { createMenu, getMenuBySlug, listMenus } from "@/lib/menu-store";
import { checkRateLimit } from "@/lib/rate-limit";
import { normalizeSlug, validateSlug } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
  }

  const { searchParams } = new URL(request.url);
  const slugParam = searchParams.get("slug");
  const includeArchived = searchParams.get("includeArchived") === "true";

  try {
    if (slugParam !== null) {
      const slug = normalizeSlug(slugParam);
      const slugError = validateSlug(slug);
      if (slugError) {
        return jsonError(slugError, 400);
      }

      const menu = await getMenuBySlug(slug, { includeArchived: true });
      if (!menu) {
        return jsonError(`No menu found for slug "${slug}".`, 404);
      }

      return jsonSuccess({
        menu,
        embedUrl: buildDrivePreviewUrl(menu.driveFileId),
        viewUrl: buildDriveViewUrl(menu.driveFileId),
      });
    }

    const menus = await listMenus({ includeArchived });
    return jsonSuccess({ menus });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error("GET /api/menus failed:", error);
    return jsonError("Unable to load saved menus.", 500);
  }
}

/**
 * Create-only POST handler: rejects duplicate slugs with 409 Conflict so
 * creating a new restaurant never silently overwrites another live QR code.
 * Updates must use explicit PUT /api/menus/[slug].
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }

  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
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

  const validated = parseMenuPayload(parsedBody.data);
  if (!validated.ok) {
    return jsonError(validated.error, 400, { field: validated.field });
  }

  try {
    const menu = await createMenu(validated.input);
    return jsonSuccess(
      {
        menu,
        created: true,
        menuPath: `/menu/${menu.slug}`,
        embedUrl: buildDrivePreviewUrl(menu.driveFileId),
        viewUrl: buildDriveViewUrl(menu.driveFileId),
      },
      201
    );
  } catch (error) {
    if (error instanceof DuplicateSlugError) {
      return jsonError(
        `Slug "${validated.input.slug}" is already used by another restaurant. Choose a different slug or click Edit on the existing menu to update it.`,
        409,
        { field: "slug", code: "DUPLICATE_SLUG" }
      );
    }
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error("POST /api/menus failed:", error);
    return jsonError("Unable to save menu right now. Please try again.", 500);
  }
}
