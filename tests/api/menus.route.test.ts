import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/menus/route";
import {
  DELETE,
  GET as GET_BY_SLUG,
  PATCH,
  PUT,
} from "@/app/api/menus/[slug]/route";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { resetRateLimits } from "@/lib/rate-limit";

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

describe("menus API routes", () => {
  let tmpDir: string;
  let originalPath: string | undefined;
  let originalPassword: string | undefined;
  let originalSecret: string | undefined;

  beforeEach(async () => {
    resetRateLimits();
    originalPath = process.env.MENUS_DATA_PATH;
    originalPassword = process.env.ADMIN_PASSWORD;
    originalSecret = process.env.SESSION_SECRET;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.SESSION_SECRET;
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "menuslug-api-"));
    process.env.MENUS_DATA_PATH = path.join(tmpDir, "menus.json");
  });

  afterEach(async () => {
    if (originalPath === undefined) delete process.env.MENUS_DATA_PATH;
    else process.env.MENUS_DATA_PATH = originalPath;
    if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = originalPassword;
    if (originalSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = originalSecret;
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
    expect((await foundRes.json()).embedUrl).toContain(SAMPLE_ID);

    const missingRes = await GET(
      new Request("http://localhost:3000/api/menus?slug=unknown-spot")
    );
    expect(missingRes.status).toBe(404);
  });

  it("creates, rejects duplicate with 409, explicitly updates via PUT, archives, restores, and permanently deletes", async () => {
    const createRes = await POST(
      new Request("http://localhost:3000/api/menus", {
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
      })
    );
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.menu.driveFileId).toBe(SAMPLE_ID);
    expect(createJson.menu.qrDesign.frame).toBe("coffee-cup");
    expect(createJson.menu.qrDesign.customLogoDataUrl).toBeNull();

    // Duplicate POST must return 409 Conflict instead of overwriting a live menu
    const dupRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: "Another Restaurant",
          slug: "red-pepper",
          driveInput: SAMPLE_ID,
        }),
      })
    );
    expect(dupRes.status).toBe(409);

    // Explicit PUT updates existing menu
    const putRes = await PUT(
      new Request("http://localhost:3000/api/menus/red-pepper", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: "Red Pepper Grill",
          driveInput: SAMPLE_ID,
        }),
      }),
      { params: Promise.resolve({ slug: "red-pepper" }) }
    );
    expect(putRes.status).toBe(200);
    expect((await putRes.json()).menu.restaurantName).toBe("Red Pepper Grill");

    const getRes = await GET_BY_SLUG(
      new Request("http://localhost:3000/api/menus/red-pepper"),
      { params: Promise.resolve({ slug: "red-pepper" }) }
    );
    expect(getRes.status).toBe(200);

    // Soft-delete (archive)
    const archiveRes = await DELETE(
      new Request("http://localhost:3000/api/menus/red-pepper", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ slug: "red-pepper" }) }
    );
    expect(archiveRes.status).toBe(200);
    expect((await archiveRes.json()).archived).toBe(true);

    // Restore
    const restoreRes = await PATCH(
      new Request("http://localhost:3000/api/menus/red-pepper", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      }),
      { params: Promise.resolve({ slug: "red-pepper" }) }
    );
    expect(restoreRes.status).toBe(200);
    expect((await restoreRes.json()).restored).toBe(true);

    // Permanent delete
    const hardDelRes = await DELETE(
      new Request("http://localhost:3000/api/menus/red-pepper?permanent=true", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ slug: "red-pepper" }) }
    );
    expect(hardDelRes.status).toBe(200);
    expect((await hardDelRes.json()).permanent).toBe(true);
  });

  it("requires valid session cookie when ADMIN_PASSWORD is configured", async () => {
    process.env.ADMIN_PASSWORD = "test-admin-password";
    process.env.SESSION_SECRET = "c".repeat(64);

    const unauthRes = await GET(new Request("http://localhost:3000/api/menus"));
    expect(unauthRes.status).toBe(401);

    const token = createSessionToken();
    const authRes = await GET(
      new Request("http://localhost:3000/api/menus", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      })
    );
    expect(authRes.status).toBe(200);
  });

  it("enforces security validations (CSRF origin, content-type, payload size, folder URL, reserved slug)", async () => {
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

    const mediaRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "hello",
      })
    );
    expect(mediaRes.status).toBe(415);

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

    const arrRes = await POST(
      new Request("http://localhost:3000/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "[]",
      })
    );
    expect(arrRes.status).toBe(400);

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
