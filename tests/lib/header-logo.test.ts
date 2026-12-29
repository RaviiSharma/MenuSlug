import { describe, expect, it } from "vitest";
import {
  DEFAULT_HEADER_ICON,
  normalizeHeaderIcon,
  normalizeHeaderLogo,
  validateHeaderLogoInput,
} from "@/lib/header-logo";

const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mYAAAAASUVORK5CYII=";

describe("header-logo utilities", () => {
  it("normalizes valid preset icons and falls back cleanly", () => {
    expect(normalizeHeaderIcon("coffee")).toBe("coffee");
    expect(normalizeHeaderIcon("chef-hat")).toBe("chef-hat");
    expect(normalizeHeaderIcon("unknown")).toBe(DEFAULT_HEADER_ICON);
    expect(normalizeHeaderIcon(null)).toBe(DEFAULT_HEADER_ICON);
  });

  it("allows omitted, null, empty string, HTTPS URL, and valid PNG data URL", () => {
    expect(validateHeaderLogoInput(undefined)).toEqual({ ok: true, value: null });
    expect(validateHeaderLogoInput(null)).toEqual({ ok: true, value: null });
    expect(validateHeaderLogoInput("   ")).toEqual({ ok: true, value: null });
    expect(validateHeaderLogoInput("https://cdn.example.com/logo.png")).toEqual({
      ok: true,
      value: "https://cdn.example.com/logo.png",
    });
    expect(validateHeaderLogoInput(VALID_PNG_DATA_URL)).toEqual({
      ok: true,
      value: VALID_PNG_DATA_URL,
    });
  });

  it("rejects insecure http, javascript:, SVG data URIs, credentials in URL, and spoofed bytes", () => {
    const fakePng = `data:image/png;base64,${Buffer.from("<svg/>").toString("base64")}`;
    expect(validateHeaderLogoInput("http://example.com/logo.png").ok).toBe(false);
    expect(validateHeaderLogoInput("javascript:alert(1)").ok).toBe(false);
    expect(validateHeaderLogoInput("data:image/svg+xml;base64,PHN2Zz4=").ok).toBe(false);
    expect(validateHeaderLogoInput("https://user:pass@example.com/logo.png").ok).toBe(false);
    expect(validateHeaderLogoInput(`https://example.com/${"a".repeat(2100)}.png`).ok).toBe(false);
    expect(validateHeaderLogoInput(fakePng).ok).toBe(false);
    expect(normalizeHeaderLogo("http://insecure.example.com/x.png")).toBeNull();
  });
});
