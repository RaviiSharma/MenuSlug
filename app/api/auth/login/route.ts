import {
  getClientIp,
  jsonError,
  jsonSuccess,
  parseJsonBodyWithLimit,
  verifySameOrigin,
} from "@/lib/api-utils";
import {
  createSessionToken,
  getSessionCookieOptions,
  isAuthConfigured,
  SESSION_COOKIE_NAME,
  verifyAdminPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return jsonError("Cross-origin requests are not allowed.", 403);
  }

  // Tighter rate limit on login to prevent brute-force guessing
  const rateLimit = checkRateLimit(
    `auth-login:${getClientIp(request)}`,
    10,
    60_000
  );
  if (!rateLimit.allowed) {
    return jsonError(
      "Too many sign-in attempts. Please wait a minute and try again.",
      429,
      undefined,
      { "Retry-After": String(rateLimit.retryAfterSeconds) }
    );
  }

  if (!isAuthConfigured()) {
    return jsonError(
      "Admin login is not configured yet. Set ADMIN_PASSWORD and SESSION_SECRET in your environment variables.",
      503
    );
  }

  const parsed = await parseJsonBodyWithLimit(request, 8 * 1024);
  if (!parsed.ok) {
    return jsonError(parsed.error, parsed.status);
  }

  const password =
    typeof parsed.data.password === "string" ? parsed.data.password : "";
  if (!verifyAdminPassword(password)) {
    return jsonError("Incorrect password. Please try again.", 401);
  }

  const token = createSessionToken();
  if (!token) {
    return jsonError("Unable to create session.", 500);
  }

  const response = jsonSuccess({ authenticated: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
