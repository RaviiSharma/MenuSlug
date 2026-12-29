import {
  getClientIp,
  jsonError,
  jsonSuccess,
  parseJsonBodyWithLimit,
  verifySameOrigin,
} from "@/lib/api-utils";
import { isRequestAuthenticated } from "@/lib/auth";
import { DatabaseUnavailableError } from "@/lib/db/mongodb";
import { buildDrivePreviewUrl, buildDriveViewUrl } from "@/lib/drive";
import {
  archiveMenuBySlug,
  deleteMenuBySlug,
  getMenuBySlug,
  restoreMenuBySlug,
  updateMenu,
} from "@/lib/menu-store";
import { checkRateLimit } from "@/lib/rate-limit";
import { normalizeSlug, validateSlug } from "@/lib/validation";
import { parseMenuPayload } from "@/lib/menu-payload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
  }

  const { slug: rawSlug } = await context.params;
  const slug = normalizeSlug(rawSlug);
  const slugError = validateSlug(slug);
  if (slugError) {
    return jsonError(slugError, 400);
  }

  try {
    const menu = await getMenuBySlug(slug, { includeArchived: true });
    if (!menu) {
      return jsonError(`No menu found for slug "${slug}".`, 404);
    }

    return jsonSuccess({
      menu,
      embedUrl: buildDrivePreviewUrl(menu.driveFileId),
      viewUrl: buildDriveViewUrl(menu.driveFileId),
    });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error(`GET /api/menus/${slug} failed:`, error);
    return jsonError("Unable to look up menu.", 500);
  }
}

export async function PUT(request: Request, context: RouteContext) {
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

  const { slug: rawSlug } = await context.params;
  const slug = normalizeSlug(rawSlug);
  const slugError = validateSlug(slug);
  if (slugError) {
    return jsonError(slugError, 400, { field: "slug" });
  }

  const parsedBody = await parseJsonBodyWithLimit(request);
  if (!parsedBody.ok) {
    return jsonError(parsedBody.error, parsedBody.status);
  }

  const validated = parseMenuPayload(parsedBody.data, slug);
  if (!validated.ok) {
    return jsonError(validated.error, 400, { field: validated.field });
  }

  try {
    const updated = await updateMenu(slug, validated.input);
    if (!updated) {
      return jsonError(`No menu found for slug "${slug}".`, 404);
    }

    return jsonSuccess({
      menu: updated,
      created: false,
      menuPath: `/menu/${updated.slug}`,
      embedUrl: buildDrivePreviewUrl(updated.driveFileId),
      viewUrl: buildDriveViewUrl(updated.driveFileId),
    });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error(`PUT /api/menus/${slug} failed:`, error);
    return jsonError("Unable to update menu right now.", 500);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }
  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
  }

  const { slug: rawSlug } = await context.params;
  const slug = normalizeSlug(rawSlug);
  const slugError = validateSlug(slug);
  if (slugError) {
    return jsonError(slugError, 400);
  }

  const parsedBody = await parseJsonBodyWithLimit(request, 8 * 1024);
  if (!parsedBody.ok) {
    return jsonError(parsedBody.error, parsedBody.status);
  }

  const action = parsedBody.data.action;
  if (action !== "restore") {
    return jsonError("Unsupported action.", 400);
  }

  try {
    const restored = await restoreMenuBySlug(slug);
    if (!restored) {
      return jsonError(`No archived menu found for slug "${slug}".`, 404);
    }
    return jsonSuccess({ restored: true, slug });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error(`PATCH /api/menus/${slug} failed:`, error);
    return jsonError("Unable to restore menu.", 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }
  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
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

  const permanent = new URL(request.url).searchParams.get("permanent") === "true";

  try {
    const ok = permanent
      ? await deleteMenuBySlug(slug)
      : await archiveMenuBySlug(slug);
    if (!ok) {
      return jsonError(`No menu found for slug "${slug}".`, 404);
    }

    return jsonSuccess({
      deleted: true,
      archived: !permanent,
      permanent,
      slug,
    });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error(`DELETE /api/menus/${slug} failed:`, error);
    return jsonError("Unable to delete menu.", 500);
  }
}
