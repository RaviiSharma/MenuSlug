import { NextResponse } from "next/server";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, must-revalidate",
} as const;

export const MAX_REQUEST_BODY_BYTES = 3.5 * 1024 * 1024; // 3.5 MB (safely below Vercel's 4.5 MB limit)

export function jsonSuccess<T>(payload: T, status = 200): NextResponse<T> {
  return NextResponse.json(payload, { status, headers: NO_STORE_HEADERS });
}

export function jsonError(
  error: string,
  status: number,
  extra?: Record<string, unknown>,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(
    { error, ...(extra ?? {}) },
    { status, headers: { ...NO_STORE_HEADERS, ...(extraHeaders ?? {}) } }
  );
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Verifies same-origin for mutating browser requests when an Origin header is sent.
 * Non-browser CLI clients without an Origin header continue to work cleanly.
 */
export function verifySameOrigin(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return true;

  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const requestHost = (
    forwardedHost ||
    request.headers.get("host")?.trim().toLowerCase() ||
    new URL(request.url).host.toLowerCase()
  );

  return originHost === requestHost;
}

export type ParsedJsonResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

/**
 * Safely parses a JSON object body while enforcing Content-Type and byte size limits.
 */
export async function parseJsonBodyWithLimit(
  request: Request,
  maxBytes = MAX_REQUEST_BODY_BYTES
): Promise<ParsedJsonResult> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType && !contentType.includes("application/json")) {
    return {
      ok: false,
      status: 415,
      error: "Content-Type must be application/json.",
    };
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: "Request payload is too large (4 MB max).",
    };
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Could not read request body." };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: "Request payload is too large (4 MB max).",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON request body." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      status: 400,
      error: "Request body must be a JSON object.",
    };
  }

  return { ok: true, data: parsed as Record<string, unknown> };
}
