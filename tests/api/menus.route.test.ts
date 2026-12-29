import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/menus/route";
import { DELETE, GET as GET_BY_SLUG } from "@/app/api/menus/[slug]/route";
import { resetRateLimits } from "@/lib/rate-limit";

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

describe("menus API routes", () => {
  let tmpDir: string;
  let originalPath: string | undefined;

  beforeEach(async () => {
    resetRateLimits();
    originalPath = process.env.MENUS_DATA_PATH;
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "menuslug-api-"));
    process.env.MENUS_DATA_PATH = path.join(tmpDir, "menus.json");
  });

  afterEach(async () => {
    if (originalPath === undefined) delete process.env.MENUS_DATA_PATH;
    else process.env.MENUS_DATA_PATH = originalPath;
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("lists seeded menus and supports ?slug= lookup", async () => {
    const listRes = await GET(new Request("http://localhost:3000/api/menus"));
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.menus[0]?.slug).toBe("royal-spice");

    const foundRes = await GET(
      new Request("http://localhost:3000/api/menus?slug=royal-spice")
    );
    expect(foundRes.status).toBe(200);
    const foundJson = await foundRes.json();
    expect(foundJson.embedUrl).toContain(SAMPLE_ID);

    const missingRes = await GET(
      new Request("http://localhost:3000/api/menus?slug=unknown-spot")
    );
    expect(missingRes.status).toBe(404);
  });

  it("creates, updates, looks up via [slug], and deletes a menu", async () => {
    const createReq = new Request("http://localhost:3000/api/menus", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        Host: "localhost:3000",
      },
      body: JSON.stringify({
        restaurantName: "Red Pepper",
        slug: "red-pepper",
        driveInput: `https://drive.google.com/file/d/${SAMPLE_ID}/view?usp=sharing`,
        qrDesign: {
          frame: "coffee-cup",
          customLogoDataUrl: "javascript:alert(1)",
        },
      }),
    });

    const createRes = await POST(createReq);
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.menu.driveFileId).toBe(SAMPLE_ID);
    expect(createJson.menu.qrDesign.frame).toBe("coffee-cup");
    expect(createJson.menu.qrDesign.customLogoDataUrl).toBeNull();

    const updateRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: "Red Pepper Grill",
          slug: "red-pepper",
          driveInput: SAMPLE_ID,
        }),
      })
    );
    expect(updateRes.status).toBe(200);
    expect((await updateRes.json()).created).toBe(false);

    const getRes = await GET_BY_SLUG(
      new Request("http://localhost:3000/api/menus/red-pepper"),
      { params: Promise.resolve({ slug: "red-pepper" }) }
    );
    expect(getRes.status).toBe(200);

    const delRes = await DELETE(
      new Request("http://localhost:3000/api/menus/red-pepper", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ slug: "red-pepper" }) }
    );
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).deleted).toBe(true);
  });

  it("enforces security validations (CSRF origin, content-type, payload size, folder URL, reserved slug)", async () => {
    // Cross-origin CSRF block
    const csrfRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example.com",
          Host: "localhost:3000",
        },
        body: JSON.stringify({}),
      })
    );
    expect(csrfRes.status).toBe(403);

    // Unsupported Media Type
    const mediaRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "hello",
      })
    );
    expect(mediaRes.status).toBe(415);

    // Oversized body (413)
    const bigRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(5 * 1024 * 1024),
        },
        body: "{}",
      })
    );
    expect(bigRes.status).toBe(413);

    // Invalid JSON array
    const arrRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "[]",
      })
    );
    expect(arrRes.status).toBe(400);

    // Reserved slug
    const reservedRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: "Admin Cafe",
          slug: "admin",
          driveInput: SAMPLE_ID,
        }),
      })
    );
    expect(reservedRes.status).toBe(400);

    // Folder URL rejected
    const folderRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: "Folder Cafe",
          slug: "folder-cafe",
          driveInput: `https://drive.google.com/drive/folders/${SAMPLE_ID}`,
        }),
      })
    );
    expect(folderRes.status).toBe(400);
  });

  it("rate-limits abusive bursts with HTTP 429", async () => {
    let lastStatus = 200;
    for (let i = 0; i < 42; i++) {
      const res = await DELETE(
        new Request("http://localhost:3000/api/menus/missing-item", {
          method: "DELETE",
          headers: { "x-forwarded-for": "203.0.113.10" },
        }),
        { params: Promise.resolve({ slug: "missing-item" }) }
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});
