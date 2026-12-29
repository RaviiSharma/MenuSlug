import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildDriveDownloadUrl,
  buildDrivePreviewUrl,
  buildDriveViewUrl,
  checkDriveFileAccess,
  extractDriveFileId,
  isValidDriveFileId,
} from "@/lib/drive";

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

describe("drive utilities", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("extractDriveFileId", () => {
    it("extracts ID from standard view, preview, edit, open, and uc links", () => {
      expect(
        extractDriveFileId(
          `https://drive.google.com/file/d/${SAMPLE_ID}/view?usp=sharing`
        )
      ).toBe(SAMPLE_ID);
      expect(
        extractDriveFileId(`https://drive.google.com/file/d/${SAMPLE_ID}/preview`)
      ).toBe(SAMPLE_ID);
      expect(
        extractDriveFileId(`https://drive.google.com/file/d/${SAMPLE_ID}/edit`)
      ).toBe(SAMPLE_ID);
      expect(
        extractDriveFileId(`https://drive.google.com/open?id=${SAMPLE_ID}`)
      ).toBe(SAMPLE_ID);
      expect(
        extractDriveFileId(
          `https://drive.google.com/uc?export=download&id=${SAMPLE_ID}`
        )
      ).toBe(SAMPLE_ID);
      expect(
        extractDriveFileId(`drive.google.com/file/d/${SAMPLE_ID}/view`)
      ).toBe(SAMPLE_ID);
    });

    it("accepts raw Drive file IDs with surrounding whitespace", () => {
      expect(extractDriveFileId(`  ${SAMPLE_ID}  `)).toBe(SAMPLE_ID);
    });

    it("rejects folder URLs, non-Google domains, empty strings, and short IDs", () => {
      expect(
        extractDriveFileId(`https://drive.google.com/drive/folders/${SAMPLE_ID}`)
      ).toBeNull();
      expect(
        extractDriveFileId(`https://evil.example.com/file/d/${SAMPLE_ID}/view`)
      ).toBeNull();
      expect(extractDriveFileId("")).toBeNull();
      expect(extractDriveFileId("too-short")).toBeNull();
      expect(extractDriveFileId("not a url at all")).toBeNull();
    });
  });

  describe("URL builders", () => {
    it("builds preview, view, and download URLs safely", () => {
      expect(buildDrivePreviewUrl(SAMPLE_ID)).toBe(
        `https://drive.google.com/file/d/${SAMPLE_ID}/preview`
      );
      expect(buildDrivePreviewUrl(SAMPLE_ID, 12345.9)).toBe(
        `https://drive.google.com/file/d/${SAMPLE_ID}/preview?v=12345`
      );
      expect(buildDrivePreviewUrl(SAMPLE_ID, -10)).toBe(
        `https://drive.google.com/file/d/${SAMPLE_ID}/preview`
      );
      expect(buildDriveViewUrl(SAMPLE_ID)).toBe(
        `https://drive.google.com/file/d/${SAMPLE_ID}/view`
      );
      expect(buildDriveDownloadUrl(SAMPLE_ID)).toBe(
        `https://drive.google.com/uc?export=download&id=${SAMPLE_ID}`
      );
    });

    it("validates raw Drive ID format strictly", () => {
      expect(isValidDriveFileId(SAMPLE_ID)).toBe(true);
      expect(isValidDriveFileId("../../secret")).toBe(false);
    });
  });

  describe("checkDriveFileAccess", () => {
    it("blocks invalid file IDs without issuing fetch (SSRF guard)", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const status = await checkDriveFileAccess("bad/id");
      expect(status.state).toBe("not_found");
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("detects restricted redirect to accounts.google.com", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { location: "https://accounts.google.com/ServiceLogin" },
        })
      );
      const status = await checkDriveFileAccess(SAMPLE_ID);
      expect(status.state).toBe("restricted");
    });

    it("detects 401/403 as restricted and 404 as not_found", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(null, { status: 403 })
      );
      expect((await checkDriveFileAccess(SAMPLE_ID)).state).toBe("restricted");

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(null, { status: 404 })
      );
      expect((await checkDriveFileAccess(SAMPLE_ID)).state).toBe("not_found");
    });

    it("detects private and missing HTML titles on 200 responses", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("<title>You need access</title>", { status: 200 })
      );
      expect((await checkDriveFileAccess(SAMPLE_ID)).state).toBe("restricted");

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("<title>Page Not Found</title>", { status: 200 })
      );
      expect((await checkDriveFileAccess(SAMPLE_ID)).state).toBe("not_found");

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("<title>Menu.pdf - Google Drive</title>", { status: 200 })
      );
      expect((await checkDriveFileAccess(SAMPLE_ID)).state).toBe("accessible");
    });

    it("fails open to unknown on network errors or timeouts", async () => {
      vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("timeout"));
      expect((await checkDriveFileAccess(SAMPLE_ID)).state).toBe("unknown");
    });
  });
});
