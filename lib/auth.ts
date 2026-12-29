import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "menuslug_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

interface SessionPayload {
  role: "admin";
  iat: number;
  exp: number;
}

function getAdminPassword(): string | null {
  const pwd = process.env.ADMIN_PASSWORD?.trim();
  return pwd ? pwd : null;
}

function getSessionSecret(): string | null {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  // Local convenience fallback when ADMIN_PASSWORD is set without SESSION_SECRET
  const pwd = getAdminPassword();
  if (pwd && process.env.VERCEL !== "1") {
    return createHash("sha256").update(`menuslug-dev:${pwd}`).digest("hex");
  }
  return null;
}

export function isAuthConfigured(): boolean {
  return Boolean(getAdminPassword() && getSessionSecret());
}

/**
 * In production on Vercel, admin routes fail closed until ADMIN_PASSWORD + SESSION_SECRET are set.
 * Locally (non-Vercel), omitting ADMIN_PASSWORD allows frictionless development and testing.
 */
export function isAuthRequired(): boolean {
  if (getAdminPassword()) return true;
  return process.env.VERCEL === "1";
}

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyAdminPassword(candidate: string): boolean {
  const configured = getAdminPassword();
  if (!configured || !candidate) return false;
  return timingSafeEqual(sha256Buffer(candidate), sha256Buffer(configured));
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createSessionToken(nowSeconds = Math.floor(Date.now() / 1000)): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const payload: SessionPayload = {
    role: "admin",
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowSeconds = Math.floor(Date.now() / 1000)
): boolean {
  if (!token) return false;
  const secret = getSessionSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return false;

  const expected = signPayload(encoded, secret);
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (parsed.role !== "admin") return false;
    if (typeof parsed.exp !== "number" || parsed.exp <= nowSeconds) return false;
    return true;
  } catch {
    return false;
  }
}

export function getCookieValue(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function isRequestAuthenticated(request: Request): boolean {
  if (!isAuthRequired()) return true;
  if (!isAuthConfigured()) return false;
  const token = getCookieValue(request, SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}

export async function isServerComponentAuthenticated(): Promise<boolean> {
  if (!isAuthRequired()) return true;
  if (!isAuthConfigured()) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
