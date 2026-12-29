import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/menu/[slug]/favicon/route";
import { createMenu } from "@/lib/menu-store";

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";
const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mYAAAAASUVORK5CYII=";

describe("GET /menu/[slug]/favicon", () => {
  let tmpDir: string;
  let originalPath: string | undefined;

  beforeEach(async () => {
    originalPath = process.env.MENUS_DATA_PATH;
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "menuslug-fav-"));
    process.env.MENUS_DATA_PATH = path.join(tmpDir, "menus.json");
  });

  afterEach(async () => {
    if (originalPath === undefined) delete process.env.MENUS_DATA_PATH;
    else process.env.MENUS_DATA_PATH = originalPath;
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("returns crisp SVG favicon for preset icon", async () => {
    await createMenu({
      slug: "chef-spot",
      restaurantName: "Chef Spot",
      driveFileId: SAMPLE_ID,
      driveUrl: "",
      qrColor: "#1c1917",
      qrBgColor: "#ffffff",
      qrSize: 240,
      showLabel: true,
      subtitle: "",
      headerIcon: "chef-hat",
      headerLogo: null,
    });

    const res = await GET(new Request("http://localhost:3000/menu/chef-spot/favicon"), {
      params: Promise.resolve({ slug: "chef-spot" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/svg+xml");
    const svg = await res.text();
    expect(svg).toContain("<svg");
    expect(svg).toContain("#fef3c7");
  });

  it("returns binary PNG favicon for uploaded image", async () => {
    await createMenu({
      slug: "png-spot",
      restaurantName: "PNG Spot",
      driveFileId: SAMPLE_ID,
      driveUrl: "",
      qrColor: "#1c1917",
      qrBgColor: "#ffffff",
      qrSize: 240,
      showLabel: true,
      subtitle: "",
      headerIcon: "utensils",
      headerLogo: VALID_PNG_DATA_URL,
    });

    const res = await GET(new Request("http://localhost:3000/menu/png-spot/favicon"), {
      params: Promise.resolve({ slug: "png-spot" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("redirects external HTTPS logo URLs cleanly and returns 404 for unknown slug", async () => {
    await createMenu({
      slug: "url-spot",
      restaurantName: "URL Spot",
      driveFileId: SAMPLE_ID,
      driveUrl: "",
      qrColor: "#1c1917",
      qrBgColor: "#ffffff",
      qrSize: 240,
      showLabel: true,
      subtitle: "",
      headerIcon: "utensils",
      headerLogo: "https://cdn.example.com/favicon.png",
    });

    const redir = await GET(new Request("http://localhost:3000/menu/url-spot/favicon"), {
      params: Promise.resolve({ slug: "url-spot" }),
    });
    expect(redir.status).toBe(302);
    expect(redir.headers.get("location")).toBe("https://cdn.example.com/favicon.png");

    const missing = await GET(new Request("http://localhost:3000/menu/nope/favicon"), {
      params: Promise.resolve({ slug: "nope" }),
    });
    expect(missing.status).toBe(404);
  });
});
