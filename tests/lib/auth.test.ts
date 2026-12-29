import { afterEach, describe, expect, it } from "vitest";
import {
  createSessionToken,
  getCookieValue,
  isAuthConfigured,
  isAuthRequired,
  isRequestAuthenticated,
  SESSION_COOKIE_NAME,
  verifyAdminPassword,
  verifySessionToken,
} from "@/lib/auth";

describe("admin session auth", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("bypasses auth in local dev when ADMIN_PASSWORD is unset, fails closed on Vercel", () => {
    delete process.env.ADMIN_PASSWORD;
    delete process.env.SESSION_SECRET;
    delete process.env.VERCEL;
    expect(isAuthRequired()).toBe(false);
    expect(isRequestAuthenticated(new Request("http://localhost:3000/api/menus"))).toBe(true);

    process.env.VERCEL = "1";
    expect(isAuthRequired()).toBe(true);
    expect(isAuthConfigured()).toBe(false);
    expect(isRequestAuthenticated(new Request("http://localhost:3000/api/menus"))).toBe(false);
  });

  it("verifies password securely and signs/verifies HMAC session tokens", () => {
    process.env.ADMIN_PASSWORD = "super-secret-password-123";
    process.env.SESSION_SECRET = "a".repeat(64);

    expect(isAuthConfigured()).toBe(true);
    expect(verifyAdminPassword("super-secret-password-123")).toBe(true);
    expect(verifyAdminPassword("wrong-password")).toBe(false);
    expect(verifyAdminPassword("")).toBe(false);

    const token = createSessionToken(1000);
    expect(token).toBeTruthy();
    expect(verifySessionToken(token, 1001)).toBe(true);

    // Expired token rejected
    expect(verifySessionToken(token, 1000 + 60 * 60 * 24 * 8)).toBe(false);

    // Tampered token rejected
    expect(verifySessionToken(`${token}x`, 1001)).toBe(false);
    expect(verifySessionToken("invalid.token", 1001)).toBe(false);
  });

  it("parses cookie values and authenticates requests", () => {
    process.env.ADMIN_PASSWORD = "studio-password";
    process.env.SESSION_SECRET = "b".repeat(64);
    const token = createSessionToken();

    const authedReq = new Request("http://localhost:3000/api/menus", {
      headers: { cookie: `other=1; ${SESSION_COOKIE_NAME}=${encodeURIComponent(token ?? "")}` },
    });
    expect(getCookieValue(authedReq, SESSION_COOKIE_NAME)).toBe(token);
    expect(isRequestAuthenticated(authedReq)).toBe(true);

    const anonReq = new Request("http://localhost:3000/api/menus");
    expect(isRequestAuthenticated(anonReq)).toBe(false);
  });
});
