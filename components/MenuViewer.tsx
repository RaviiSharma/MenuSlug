"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { RestaurantAvatar } from "@/components/ui/RestaurantAvatar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import {
  buildDrivePreviewUrl,
  buildDriveViewUrl,
  type DriveAccessStatus,
} from "@/lib/drive";
import {
  DEFAULT_HEADER_ICON,
  type MenuHeaderIconId,
} from "@/lib/header-logo";

interface MenuViewerProps {
  restaurantName: string;
  slug: string;
  driveFileId: string;
  driveAccess: DriveAccessStatus;
  headerIcon?: MenuHeaderIconId;
  headerLogo?: string | null;
  backFallbackHref?: string;
}

const RESIZE_RELOAD_THRESHOLD_PX = 80;

export function MenuViewer({
  restaurantName,
  slug,
  driveFileId,
  driveAccess,
  headerIcon = DEFAULT_HEADER_ICON,
  headerLogo = null,
  backFallbackHref = "/",
}: MenuViewerProps) {
  const router = useRouter();
  const stageRef = useRef<HTMLElement | null>(null);
  const lastSizeRef = useRef<{ width: number; height: number } | null>(null);

  const [refreshVersion, setRefreshVersion] = useState<number | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSlowLoad, setIsSlowLoad] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const embedUrl = buildDrivePreviewUrl(driveFileId, refreshVersion ?? undefined);
  const viewUrl = buildDriveViewUrl(driveFileId);

  const hasAccessWarning =
    driveAccess.state === "restricted" || driveAccess.state === "not_found";

  // Show a gentle fallback hint if Drive takes longer than 7s to finish loading
  useEffect(() => {
    if (!isLoading) {
      setIsSlowLoad(false);
      return;
    }
    const timer = setTimeout(() => {
      setIsSlowLoad(true);
    }, 7000);
    return () => clearTimeout(timer);
  }, [isLoading, iframeKey]);

  // Refit Google Drive's cross-origin /preview canvas when viewport changes significantly
  // (e.g. phone orientation rotation or DevTools desktop <-> mobile switch).
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextWidth = Math.round(entry.contentRect.width);
      const nextHeight = Math.round(entry.contentRect.height);
      if (nextWidth <= 0 || nextHeight <= 0) return;

      const prev = lastSizeRef.current;
      if (!prev) {
        lastSizeRef.current = { width: nextWidth, height: nextHeight };
        return;
      }

      const widthDelta = Math.abs(nextWidth - prev.width);
      const heightDelta = Math.abs(nextHeight - prev.height);
      if (
        widthDelta < RESIZE_RELOAD_THRESHOLD_PX &&
        heightDelta < RESIZE_RELOAD_THRESHOLD_PX * 2
      ) {
        return;
      }

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        lastSizeRef.current = { width: nextWidth, height: nextHeight };
        setIsLoading(true);
        setIframeKey((k) => k + 1);
      }, 350);
    });

    observer.observe(el);
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, []);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      const referrer = document.referrer;
      if (referrer) {
        try {
          if (new URL(referrer).origin === window.location.origin) {
            router.back();
            return;
          }
        } catch {
          // Malformed referrer — fall through to safe fallback route
        }
      }
    }
    router.push(backFallbackHref);
  };

  const handleRefresh = () => {
    setIsLoading(true);
    setIsSlowLoad(false);
    setRefreshVersion(Date.now());
    setIframeKey((prev) => prev + 1);
    router.refresh();
  };

  return (
    <div className="fixed inset-0 flex h-dvh w-full flex-col overflow-hidden bg-canvas">
      {/* Compact Sticky Responsive Customer Header */}
      <header className="z-20 shrink-0 border-b border-border bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] py-2 sm:gap-3 sm:px-5 sm:py-2.5 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              title="Go back"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink shadow-xs hover:border-accent/50 hover:bg-surface-muted hover:text-accent hover:shadow-sm"
            >
              <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            <RestaurantAvatar
              name={restaurantName}
              icon={headerIcon}
              logo={headerLogo}
              size="md"
            />

            <div className="min-w-0 flex-1">
              <h1
                className="truncate font-extrabold leading-tight tracking-tight text-ink"
                style={{ fontSize: "clamp(0.9rem, 0.78rem + 0.48vw, 1.15rem)" }}
              >
                {restaurantName}
              </h1>
              {/* <p
                className="truncate font-mono font-medium text-ink-muted"
                style={{ fontSize: "clamp(0.65rem, 0.62rem + 0.12vw, 0.72rem)" }}
              >
                /menu/{slug}
              </p> */}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Refresh menu PDF"
              title="Refresh menu PDF"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink shadow-xs hover:border-accent/50 hover:bg-surface-muted hover:shadow-sm sm:px-3"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${isLoading ? "animate-spin text-accent" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <a
              href={viewUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open PDF"
              className="btn-fx inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-stone-800 hover:shadow-md sm:px-3"
            >
              <span className="hidden min-[400px]:inline">Open PDF</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 sm:h-3 sm:w-3" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => setShowHelp((prev) => !prev)}
              aria-expanded={showHelp}
              aria-controls="viewer-help-panel"
              aria-label={
                showHelp
                  ? "Hide menu troubleshooting tips"
                  : "Show menu troubleshooting tips"
              }
              title={showHelp ? "Hide help" : "Help"}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-accent/50 hover:bg-surface-muted hover:text-ink hover:shadow-xs"
            >
              {showHelp ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Server-Detected Google Drive Sharing / Not-Found Banner */}
      {hasAccessWarning && (
        <div className="shrink-0 border-b border-amber-300 bg-amber-50 px-3 py-2.5 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <StatusBanner tone="warning" className="border-0 bg-transparent p-0">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-950 sm:text-sm">
                    {driveAccess.state === "restricted"
                      ? "Google Drive permissions may be restricted"
                      : "Menu PDF not found on Google Drive"}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
                    {driveAccess.reason}
                  </p>
                </div>

                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-fx inline-flex min-h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-100 hover:shadow-xs"
                >
                  Try Open PDF
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </StatusBanner>
          </div>
        </div>
      )}

      {/* Optional Troubleshooting Panel */}
      {showHelp && (
        <div
          id="viewer-help-panel"
          className="shrink-0 border-b border-border bg-surface-muted px-3 py-3 sm:px-6"
        >
          <div className="mx-auto max-w-5xl text-xs leading-relaxed text-ink-muted sm:text-sm">
            <p className="font-semibold text-ink">Menu not displaying?</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>
                Tap <strong>Open PDF</strong> above to view the menu directly in
                Google Drive or your phone&apos;s PDF reader.
              </li>
              <li>
                If you just updated the menu, tap <strong>Refresh</strong>. Drive
                typically serves newly uploaded versions within 1–2 minutes.
              </li>
              <li>
                Restaurant owners: confirm Drive sharing is set to{" "}
                <strong>Anyone with the link → Viewer</strong>.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Full-Viewport Edge-to-Edge PDF Embed Stage */}
      <main
        ref={stageRef}
        className="relative min-h-0 w-full flex-1 overflow-hidden bg-[#1f1f1f] pb-[env(safe-area-inset-bottom)]"
      >
        {isLoading && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-canvas/95 px-6 text-center"
          >
            <Loader2
              className="h-7 w-7 animate-spin text-accent"
              aria-hidden="true"
            />
            <p className="max-w-xs break-words text-sm font-semibold text-ink">
              Loading {restaurantName} menu…
            </p>
            {isSlowLoad && (
              <div className="pointer-events-auto mt-2 max-w-sm rounded-xl border border-border bg-surface p-4 shadow-sm">
                <p className="text-xs leading-relaxed text-ink-muted">
                  Taking longer than usual? If your browser blocks embedded
                  Drive previews or permissions are restricted, open the PDF
                  directly.
                </p>
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-fx mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 hover:shadow-md"
                >
                  Open PDF Directly
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        )}

        <iframe
          key={iframeKey}
          src={embedUrl}
          width="100%"
          height="100%"
          title={`${restaurantName} Menu PDF`}
          allow="autoplay"
          loading="eager"
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => setIsLoading(false)}
          className="absolute inset-0 block h-full w-full max-w-none border-0 bg-[#1f1f1f]"
        />
      </main>
    </div>
  );
}
