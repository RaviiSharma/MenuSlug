const RAW_DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{15,100}$/;

const DRIVE_PATH_PATTERNS = [
  /\/file\/d\/([a-zA-Z0-9_-]{15,100})/,
  /\/d\/([a-zA-Z0-9_-]{15,100})(?:[/?#]|$)/,
];

export function isValidDriveFileId(value: string): boolean {
  return RAW_DRIVE_ID_REGEX.test(value.trim());
}

/**
 * Extracts a Google Drive file ID from common share links or accepts a raw ID.
 * Rejects folder URLs and non-Google hosts so only real Drive file IDs pass through.
 */
export function extractDriveFileId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Reject Drive folder links explicitly
  if (/drive\.google\.com\/.*\/folders\//i.test(trimmed)) {
    return null;
  }

  // Raw Drive file ID pasted directly
  if (RAW_DRIVE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  // Parse as URL so host and query parameters (?id=...) are validated safely
  let candidateUrl: URL | null = null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    candidateUrl = new URL(withProtocol);
  } catch {
    return null;
  }

  const hostname = candidateUrl.hostname.toLowerCase();
  const isGoogleHost =
    hostname === "drive.google.com" ||
    hostname === "docs.google.com" ||
    hostname.endsWith(".google.com");

  if (!isGoogleHost) {
    return null;
  }

  for (const pattern of DRIVE_PATH_PATTERNS) {
    const match = candidateUrl.pathname.match(pattern);
    if (match?.[1] && RAW_DRIVE_ID_REGEX.test(match[1])) {
      return match[1];
    }
  }

  const idParam = candidateUrl.searchParams.get("id");
  if (idParam && RAW_DRIVE_ID_REGEX.test(idParam)) {
    return idParam;
  }

  return null;
}

export function buildDrivePreviewUrl(
  fileId: string,
  cacheBust?: number
): string {
  const encodedId = encodeURIComponent(fileId.trim());
  const base = `https://drive.google.com/file/d/${encodedId}/preview`;
  if (typeof cacheBust === "number" && Number.isFinite(cacheBust) && cacheBust > 0) {
    return `${base}?v=${Math.floor(cacheBust)}`;
  }
  return base;
}

export function buildDriveViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId.trim())}/view`;
}

export function buildDriveDownloadUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId.trim())}`;
}

export type DriveAccessStatus =
  | { state: "accessible" }
  | { state: "restricted"; reason: string }
  | { state: "not_found"; reason: string }
  | { state: "unknown" };

/**
 * Lightweight server-side check to detect obvious Drive permission issues.
 * Strictly validates fileId before fetching to prevent SSRF and fails open
 * ("unknown") if Drive rate-limits or times out.
 */
export async function checkDriveFileAccess(
  fileId: string
): Promise<DriveAccessStatus> {
  if (!isValidDriveFileId(fileId)) {
    return {
      state: "not_found",
      reason: "The saved Google Drive File ID is invalid.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(buildDrivePreviewUrl(fileId), {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; MenuSlugViewer/1.0; +https://localhost)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location") ?? "";
      if (
        /accounts\.google\.com/i.test(location) ||
        /ServiceLogin/i.test(location) ||
        /requestaccess/i.test(location)
      ) {
        return {
          state: "restricted",
          reason:
            'This menu PDF requires Google sign-in. In Google Drive, change General access to "Anyone with the link" (Viewer).',
        };
      }
      return { state: "unknown" };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        state: "restricted",
        reason:
          'Access to this Google Drive PDF is restricted. Set sharing to "Anyone with the link" (Viewer).',
      };
    }

    if (response.status === 404) {
      return {
        state: "not_found",
        reason:
          "Google Drive could not find this PDF. Check that the File ID is correct and the file has not been moved to Trash.",
      };
    }

    if (response.ok) {
      const html = (await response.text()).slice(0, 12000);
      const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
      const title = (titleMatch?.[1] ?? "").toLowerCase();

      if (
        title.includes("access denied") ||
        title.includes("you need access") ||
        title.includes("request access") ||
        title.includes("sign in")
      ) {
        return {
          state: "restricted",
          reason:
            'Google Drive reports this file is private. Share it as "Anyone with the link" (Viewer) so guests can view it without signing in.',
        };
      }

      if (
        title.includes("page not found") ||
        title.includes("file not found")
      ) {
        return {
          state: "not_found",
          reason:
            "This Google Drive file appears to be missing or deleted. Verify the File ID and try again.",
        };
      }

      return { state: "accessible" };
    }

    return { state: "unknown" };
  } catch {
    return { state: "unknown" };
  } finally {
    clearTimeout(timeout);
  }
}
