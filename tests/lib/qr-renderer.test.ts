import { describe, expect, it } from "vitest";
import {
  DEFAULT_QR_DESIGN,
  FRAME_OPTIONS,
  normalizeQrDesign,
} from "@/lib/qr-design";
import { QR_QUIET_ZONE_MODULES, renderStyledQrSvg } from "@/lib/qr-renderer";

const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mYAAAAASUVORK5CYII=";

describe("renderStyledQrSvg", () => {
  it("renders valid SVG markup for every single frame option", () => {
    for (const frame of FRAME_OPTIONS) {
      const design = normalizeQrDesign({
        ...DEFAULT_QR_DESIGN,
        frame: frame.id,
        frameText: "SCAN MENU",
      });
      const result = renderStyledQrSvg("https://example.com/menu/royal-spice", design, {
        idPrefix: `test-${frame.id}`,
      });
      expect(result.svgMarkup).toContain("<svg");
      expect(result.svgMarkup).toContain("</svg>");
      expect(result.width).toBeGreaterThan(200);
      expect(result.height).toBeGreaterThan(200);
      expect(result.matrixSize).toBeGreaterThanOrEqual(21);
    }
  });

  it("includes linear and radial gradient definitions when enabled", () => {
    const design = normalizeQrDesign({
      ...DEFAULT_QR_DESIGN,
      dotColor: {
        color: "#231a1b",
        gradient: {
          enabled: true,
          type: "linear",
          startColor: "#231a1b",
          endColor: "#e04f4f",
          rotation: 90,
        },
      },
      bgColor: {
        color: "#ffffff",
        gradient: {
          enabled: true,
          type: "radial",
          startColor: "#ffffff",
          endColor: "#ffe8e8",
          rotation: 0,
        },
      },
    });
    const { svgMarkup } = renderStyledQrSvg("https://example.com/menu/a", design);
    expect(svgMarkup).toContain("<linearGradient");
    expect(svgMarkup).toContain("<radialGradient");
  });

  it("omits opaque background rect when transparentBackground is enabled with no frame", () => {
    const design = normalizeQrDesign({
      ...DEFAULT_QR_DESIGN,
      frame: "none",
      transparentBackground: true,
    });
    const { svgMarkup } = renderStyledQrSvg("https://example.com/menu/a", design);
    expect(svgMarkup).not.toContain('<rect x="0" y="0"');
    expect(svgMarkup).toContain('fill-rule="evenodd"');
  });

  it("embeds preset SVG logos and custom data-URI logos safely", () => {
    const withPreset = renderStyledQrSvg("https://example.com/menu/a", {
      ...DEFAULT_QR_DESIGN,
      logoPreset: "utensils",
    });
    expect(withPreset.svgMarkup).toContain('viewBox="0 0 100 100"');

    const withCustom = renderStyledQrSvg("https://example.com/menu/a", {
      ...DEFAULT_QR_DESIGN,
      customLogoDataUrl: VALID_PNG_DATA_URL,
    });
    expect(withCustom.svgMarkup).toContain("<image href=");
    expect(withCustom.svgMarkup).toContain("clip-path=");
  });

  it("enforces an ISO 4-module white quiet zone around the QR matrix", () => {
    expect(QR_QUIET_ZONE_MODULES).toBe(4);
    const result = renderStyledQrSvg("https://example.com/menu/a", {
      ...DEFAULT_QR_DESIGN,
      frame: "none",
      transparentBackground: false,
    });
    // Quiet zone background rect must exist when not transparent
    expect(result.svgMarkup).toContain('width="300" height="300"');
  });

  it("XML-escapes malicious characters in frame text, header label, and caption", () => {
    const { svgMarkup } = renderStyledQrSvg(
      "https://example.com/menu/a",
      {
        ...DEFAULT_QR_DESIGN,
        frameText: '<script>"&',
      },
      {
        includeHeaderLabel: "Bob's <Cafe> & Co",
        subtitle: "Scan <now>",
        showHeaderLabel: true,
      }
    );
    expect(svgMarkup).not.toContain("<script>");
    expect(svgMarkup).not.toContain("<Cafe>");
    expect(svgMarkup).toContain("&lt;SCRIPT&gt;&quot;&amp;");
    expect(svgMarkup).toContain("Bob&apos;s &lt;Cafe&gt; &amp; Co");
    expect(svgMarkup).toContain("Scan &lt;now&gt;");
  });
});
