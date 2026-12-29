import { jsonError, jsonSuccess, verifySameOrigin } from "@/lib/api-utils";
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }

  const response = jsonSuccess({ authenticated: false });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...getSessionCookieOptions(),
    maxAge: 0,
  });
  return response;
}
