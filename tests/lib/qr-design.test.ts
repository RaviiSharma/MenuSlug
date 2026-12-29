import { describe, expect, it } from "vitest";
import {
  DEFAULT_QR_DESIGN,
  normalizeCustomLogoDataUrl,
  normalizeQrDesign,
} from "@/lib/qr-design";

// Real 1x1 valid PNG (magic bytes: 89 50 4E 47 0D 0A 1A 0A)
const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mYAAAAASUVORK5CYII=";
// Minimal valid JPEG header bytes (FF D8 FF E0)
const VALID_JPEG_DATA_URL =
  `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString("base64")}`;
// Minimal valid WEBP header (RIFF....WEBP)
const VALID_WEBP_DATA_URL =
  `data:image/webp;base64,${Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "binary").toString("base64")}`;

describe("qr-design normalization & security", () => {
  it("falls back to defaults and applies legacy colors cleanly", () => {
    const normalized = normalizeQrDesign(undefined, {
      qrColor: "#112233",
      qrBgColor: "#fafafa",
    });
    expect(normalized.dotColor.color).toBe("#112233");
    expect(normalized.bgColor.color).toBe("#fafafa");
    expect(normalized.frame).toBe(DEFAULT_QR_DESIGN.frame);
    expect(normalized.eccLevel).toBe("Q");
  });

  it("sanitizes invalid enums, colors, frame text length, and negative gradient angles", () => {
    const normalized = normalizeQrDesign({
      frame: "invalid-frame",
      frameColor: "javascript:alert(1)",
      frameText: "X".repeat(100),
      dotStyle: "hacker-dots",
      dotColor: {
        color: "not-a-hex",
        gradient: {
          enabled: true,
          type: "conic",
          startColor: "#111111",
          endColor: "#e04f4f",
          rotation: -45,
        },
      },
      eccLevel: "Z",
      logoPreset: "unknown",
    });

    expect(normalized.frame).toBe(DEFAULT_QR_DESIGN.frame);
    expect(normalized.frameColor).toBe(DEFAULT_QR_DESIGN.frameColor);
    expect(normalized.frameText.length).toBe(28);
    expect(normalized.dotStyle).toBe(DEFAULT_QR_DESIGN.dotStyle);
    expect(normalized.dotColor.gradient.type).toBe("linear");
    expect(normalized.dotColor.gradient.rotation).toBe(315);
    expect(normalized.eccLevel).toBe("Q");
    expect(normalized.logoPreset).toBe("none");
  });

  describe("normalizeCustomLogoDataUrl magic-byte checks", () => {
    it("accepts genuine PNG, JPEG, and WEBP base64 images", () => {
      expect(normalizeCustomLogoDataUrl(VALID_PNG_DATA_URL)).toBe(VALID_PNG_DATA_URL);
      expect(normalizeCustomLogoDataUrl(VALID_JPEG_DATA_URL)).toBe(VALID_JPEG_DATA_URL);
      expect(normalizeCustomLogoDataUrl(VALID_WEBP_DATA_URL)).toBe(VALID_WEBP_DATA_URL);
    });

    it("rejects SVG, javascript:, spoofed MIME bytes, and oversized payloads", () => {
      const fakePngWithSvg = `data:image/png;base64,${Buffer.from("<svg onload=alert(1)>").toString("base64")}`;
      const svgUri = `data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}`;

      expect(normalizeCustomLogoDataUrl(fakePngWithSvg)).toBeNull();
      expect(normalizeCustomLogoDataUrl(svgUri)).toBeNull();
      expect(normalizeCustomLogoDataUrl("javascript:alert(1)")).toBeNull();
      expect(normalizeCustomLogoDataUrl("https://evil.com/logo.png")).toBeNull();
      expect(
        normalizeCustomLogoDataUrl(
          `data:image/png;base64,${"A".repeat(3_000_005)}`
        )
      ).toBeNull();
    });
  });
});
