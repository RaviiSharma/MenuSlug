import { expect, test } from "@playwright/test";

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

test.describe("MenuSlug targeted refinements E2E", () => {
  test("deep-link back button falls back safely to / on /menu/royal-spice", async ({
    page,
  }) => {
    await page.goto("/menu/royal-spice");
    await expect(page.getByRole("heading", { name: "Royal Spice" })).toBeVisible();
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
      "href",
      /\/menu\/royal-spice\/favicon\?v=/
    );

    const backBtn = page.getByRole("button", { name: /go back/i });
    await expect(backBtn).toBeVisible();
    await backBtn.click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(/Menu Details|Menu Content/i)).toBeVisible();
  });

  test("same-origin navigation from / to /menu/royal-spice and back works cleanly", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /open royal spice menu/i }).click();

    await expect(page).toHaveURL(/\/menu\/royal-spice$/);
    await page.getByRole("button", { name: /go back/i }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("narrow mobile (320px), tablet (768px), and desktop layouts have zero horizontal overflow", async ({
    page,
  }) => {
    for (const width of [320, 360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/menu/royal-spice");

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `Overflow detected on /menu/royal-spice at ${width}px`).toBe(false);

      await expect(page.getByRole("button", { name: /go back/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /refresh menu pdf/i })).toBeVisible();
      await expect(page.getByRole("link", { name: /open pdf/i })).toBeVisible();

      // Verify PDF iframe fills full viewport width & full remaining height
      const iframeBox = await page.locator("iframe").boundingBox();
      const headerBox = await page.locator("header").boundingBox();
      expect(iframeBox).not.toBeNull();
      expect(headerBox).not.toBeNull();
      expect(Math.round(iframeBox!.width)).toBe(width);
      expect(Math.round(iframeBox!.y + iframeBox!.height)).toBe(800);
      expect(iframeBox!.height).toBeGreaterThan(800 - headerBox!.height - 4);

      await page.goto("/");
      const homeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(homeOverflow, `Overflow detected on / at ${width}px`).toBe(false);
    }
  });

  test("creates menus with broken logo URL fallback and very long restaurant name", async ({
    page,
    request,
  }) => {
    const slug = `e2e-long-${Date.now()}`;
    const longName = "Royal Heritage Fine Dining Bistro & Craft Kitchen";

    try {
      await page.goto("/");
      await page.getByRole("button", { name: /^new( menu)?$/i }).click();
      await page.getByRole("textbox", { name: /restaurant name/i }).fill(longName);
      await page.getByLabel(/url slug/i).fill(slug);
      await page
        .getByLabel(/google drive share url or file id/i)
        .fill(SAMPLE_ID);

      // Add a broken HTTPS logo URL (should save cleanly and fall back on viewer)
      await page.getByRole("tab", { name: /image url/i }).click();
      await page
        .getByRole("textbox", { name: /https:\/\//i })
        .fill("https://invalid.invalid/nonexistent-logo.png");
      await page.getByRole("button", { name: /save & publish menu/i }).click();

      await expect(page.getByText(new RegExp(`Published "${longName}"`))).toBeVisible();

      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(`/menu/${slug}`);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow).toBe(false);
      await expect(page.getByRole("heading", { name: longName })).toBeVisible();
      // Broken image falls back gracefully to icon SVG inside header
      await expect(page.locator("header svg").first()).toBeVisible();
    } finally {
      await request.delete(`/api/menus/${slug}?permanent=true`);
    }
  });
});
