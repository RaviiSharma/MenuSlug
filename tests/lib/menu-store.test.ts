import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  deleteMenuBySlug,
  getMenuBySlug,
  listMenus,
  saveMenu,
} from "@/lib/menu-store";
import { DEFAULT_QR_DESIGN } from "@/lib/qr-design";

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

describe("menu-store persistence", () => {
  let tmpDir: string;
  let originalPath: string | undefined;

  beforeEach(async () => {
    originalPath = process.env.MENUS_DATA_PATH;
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "menuslug-store-"));
    process.env.MENUS_DATA_PATH = path.join(tmpDir, "menus.json");
  });

  afterEach(async () => {
    if (originalPath === undefined) delete process.env.MENUS_DATA_PATH;
    else process.env.MENUS_DATA_PATH = originalPath;
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("auto-seeds royal-spice when menus.json does not exist yet", async () => {
    const menus = await listMenus();
    expect(menus.length).toBe(1);
    expect(menus[0]?.slug).toBe("royal-spice");
    expect(menus[0]?.qrDesign?.frame).toBe("classic-card");
  });

  it("creates, updates preserving createdAt, and deletes a menu", async () => {
    const created = await saveMenu({
      slug: "crimson-cafe",
      restaurantName: "Crimson Cafe",
      driveFileId: SAMPLE_ID,
      driveUrl: "",
      qrColor: "#e04f4f",
      qrBgColor: "#ffffff",
      qrSize: 240,
      showLabel: true,
      subtitle: "Scan menu",
      qrDesign: DEFAULT_QR_DESIGN,
    });
    expect(created.created).toBe(true);

    const updated = await saveMenu({
      slug: "crimson-cafe",
      restaurantName: "Crimson Cafe Updated",
      driveFileId: SAMPLE_ID,
      driveUrl: "",
      qrColor: "#c93b3b",
      qrBgColor: "#ffffff",
      qrSize: 240,
      showLabel: true,
      subtitle: "Fresh menu",
      qrDesign: DEFAULT_QR_DESIGN,
    });
    expect(updated.created).toBe(false);
    expect(updated.menu.restaurantName).toBe("Crimson Cafe Updated");
    expect(updated.menu.createdAt).toBe(created.menu.createdAt);

    expect(await deleteMenuBySlug("crimson-cafe")).toBe(true);
    expect(await deleteMenuBySlug("crimson-cafe")).toBe(false);
    expect(await getMenuBySlug("crimson-cafe")).toBeNull();
  });

  it("handles concurrent serialized writes without losing any records", async () => {
    await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        saveMenu({
          slug: `bistro-${idx}`,
          restaurantName: `Bistro ${idx}`,
          driveFileId: SAMPLE_ID,
          driveUrl: "",
          qrColor: "#e04f4f",
          qrBgColor: "#ffffff",
          qrSize: 240,
          showLabel: true,
          subtitle: "Menu",
          qrDesign: DEFAULT_QR_DESIGN,
        })
      )
    );

    const all = await listMenus();
    expect(all.length).toBe(9); // 8 new + 1 seeded royal-spice
  });

  it("rejects reserved and invalid slugs at the store boundary", async () => {
    await expect(
      saveMenu({
        slug: "admin",
        restaurantName: "Bad",
        driveFileId: SAMPLE_ID,
        driveUrl: "",
        qrColor: "#000000",
        qrBgColor: "#ffffff",
        qrSize: 240,
        showLabel: true,
        subtitle: "",
      })
    ).rejects.toThrow(/reserved/i);

    expect(await getMenuBySlug("../secret")).toBeNull();
    expect(await deleteMenuBySlug("api")).toBe(false);
  });

  it("allows reads and blocks direct writes on Vercel in Zero-DB static mode", async () => {
    const prevVercel = process.env.VERCEL;
    const prevMongo = process.env.MONGODB_URI;
    process.env.VERCEL = "1";
    delete process.env.MONGODB_URI;

    try {
      const menus = await listMenus();
      expect(menus.length).toBe(1);
      expect(menus[0]?.slug).toBe("royal-spice");

      await expect(
        saveMenu({
          slug: "blocked-on-vercel",
          restaurantName: "Blocked",
          driveFileId: SAMPLE_ID,
          driveUrl: "",
          qrColor: "#1c1917",
          qrBgColor: "#ffffff",
          qrSize: 240,
          showLabel: true,
          subtitle: "Menu",
          qrDesign: DEFAULT_QR_DESIGN,
        })
      ).rejects.toThrow(/Zero-DB static mode/i);
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      if (prevMongo === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = prevMongo;
    }
  });
});
