import { describe, expect, it } from "vitest";
import {
  clampQrSize,
  getContrastingTextColor,
  getContrastRatio,
  normalizeHexColor,
  resolveSafeOrigin,
  slugify,
  validateRestaurantName,
  validateSlug,
} from "@/lib/validation";

describe("validation helpers", () => {
  describe("slugify", () => {
    it("normalizes accents, symbols, and spaces into lowercase hyphens", () => {
      expect(slugify("Café Crème & Bistro!")).toBe("cafe-creme-bistro");
      expect(slugify("   Royal   Spice   ")).toBe("royal-spice");
    });

    it("caps length at 64 characters without trailing hyphens", () => {
      const longName = "word ".repeat(30);
      const result = slugify(longName);
      expect(result.length).toBeLessThanOrEqual(64);
      expect(result.endsWith("-")).toBe(false);
    });
  });

  describe("validateSlug", () => {
    it("accepts valid lowercase slugs with hyphens and numbers", () => {
      expect(validateSlug("royal-spice")).toBeNull();
      expect(validateSlug("bistro-24")).toBeNull();
      expect(validateSlug("  Cafe-99  ")).toBeNull();
    });

    it("rejects empty, too short, too long, and malformed slugs", () => {
      expect(validateSlug("")).toMatch(/Enter a URL slug/i);
      expect(validateSlug("a")).toMatch(/at least 2/i);
      expect(validateSlug("a".repeat(65))).toMatch(/64 characters/i);
      expect(validateSlug("royal--spice")).toMatch(/lowercase letters/i);
      expect(validateSlug("-royal")).toMatch(/lowercase letters/i);
      expect(validateSlug("royal_spice")).toMatch(/lowercase letters/i);
      expect(validateSlug("../etc/passwd")).toMatch(/lowercase letters/i);
    });

    it("rejects reserved routes and prototype-pollution keys", () => {
      for (const reserved of ["api", "admin", "menu", "health", "prototype", "constructor"]) {
        expect(validateSlug(reserved)).toMatch(/reserved/i);
      }
      expect(validateSlug("__proto__")).not.toBeNull();
    });
  });

  describe("validateRestaurantName", () => {
    it("validates required and max length constraints", () => {
      expect(validateRestaurantName("Royal Spice")).toBeNull();
      expect(validateRestaurantName("   ")).toMatch(/Enter your restaurant name/i);
      expect(validateRestaurantName("A".repeat(81))).toMatch(/80 characters/i);
    });
  });

  describe("colors and sizing", () => {
    it("normalizes valid hex colors and falls back safely", () => {
      expect(normalizeHexColor("#E04F4F", "#000000")).toBe("#e04f4f");
      expect(normalizeHexColor("red", "#231a1b")).toBe("#231a1b");
      expect(normalizeHexColor("#fff", "#231a1b")).toBe("#231a1b");
      expect(normalizeHexColor(null, "#231a1b")).toBe("#231a1b");
    });

    it("clamps QR size within bounds", () => {
      expect(clampQrSize(50)).toBe(140);
      expect(clampQrSize(999)).toBe(420);
      expect(clampQrSize("260")).toBe(260);
      expect(clampQrSize(Number.NaN)).toBe(240);
    });

    it("computes WCAG contrast ratios accurately", () => {
      expect(getContrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
      expect(getContrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 2);
      expect(getContrastRatio("invalid", "#ffffff")).toBe(21);
    });

    it("picks readable contrasting text color", () => {
      expect(getContrastingTextColor("#ffffff")).toBe("#1c1917");
      expect(getContrastingTextColor("#e04f4f")).toBe("#ffffff");
      expect(getContrastingTextColor("#000000")).toBe("#ffffff");
    });
  });

  describe("resolveSafeOrigin", () => {
    it("builds safe origin from headers and blocks header injection", () => {
      expect(resolveSafeOrigin("menu.example.com", "https")).toBe(
        "https://menu.example.com"
      );
      expect(resolveSafeOrigin("localhost:3000", null)).toBe(
        "http://localhost:3000"
      );
      expect(resolveSafeOrigin("evil.com/path?x=1\r\nBad:1", "javascript")).toBe(
        "http://localhost:3000"
      );
    });
  });
});
