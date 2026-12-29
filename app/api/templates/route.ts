import {
  getClientIp,
  jsonError,
  jsonSuccess,
  parseJsonBodyWithLimit,
  verifySameOrigin,
} from "@/lib/api-utils";
import { isRequestAuthenticated } from "@/lib/auth";
import { DatabaseUnavailableError } from "@/lib/db/mongodb";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createCustomTemplate,
  deleteCustomTemplateById,
  listCustomTemplates,
} from "@/lib/repositories/template-repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
  }

  try {
    const templates = await listCustomTemplates();
    return jsonSuccess({ templates });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error("GET /api/templates failed:", error);
    return jsonError("Unable to load templates.", 500);
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }
  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
  }

  const rateLimit = checkRateLimit(
    `templates-write:${getClientIp(request)}`,
    30,
    60_000
  );
  if (!rateLimit.allowed) {
    return jsonError("Too many requests. Please wait a moment.", 429, undefined, {
      "Retry-After": String(rateLimit.retryAfterSeconds),
    });
  }

  const parsed = await parseJsonBodyWithLimit(request);
  if (!parsed.ok) {
    return jsonError(parsed.error, parsed.status);
  }

  const name = typeof parsed.data.name === "string" ? parsed.data.name : "";
  const description =
    typeof parsed.data.description === "string" ? parsed.data.description : "";

  try {
    const template = await createCustomTemplate({
      name,
      description,
      design: parsed.data.design,
    });
    return jsonSuccess({ template }, 201);
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    if (error instanceof Error && /name is required/i.test(error.message)) {
      return jsonError(error.message, 400);
    }
    console.error("POST /api/templates failed:", error);
    return jsonError("Unable to save template.", 500);
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }
  if (!isRequestAuthenticated(request)) {
    return jsonError("Authentication required.", 401);
  }

  const id = new URL(request.url).searchParams.get("id") ?? "";
  try {
    const deleted = await deleteCustomTemplateById(id);
    if (!deleted) {
      return jsonError("Template not found.", 404);
    }
    return jsonSuccess({ deleted: true, id });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(error.message, 503);
    }
    console.error("DELETE /api/templates failed:", error);
    return jsonError("Unable to delete template.", 500);
  }
}
