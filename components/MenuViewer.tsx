"use client";

import { useEffect, useState } from "react";
import {
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { StatusBanner } from "@/components/ui/StatusBanner";
import {
  buildDrivePreviewUrl,
  buildDriveViewUrl,
  type DriveAccessStatus,
} from "@/lib/drive";

interface MenuViewerProps {
  restaurantName: string;
  slug: string;
  driveFileId: string;
  driveAccess: DriveAccessStatus;
}

export function MenuViewer({
  restaurantName,
  slug,
  driveFileId,
  driveAccess,
}: MenuViewerProps) {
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

  const handleRefresh = () => {
    setIsLoading(true);
    setIsSlowLoad(false);
    setRefreshVersion(Date.now());
    setIframeKey((prev) => prev + 1);
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-canvas">
      {/* Compact Sticky Customer Header */}
      <header className="z-20 shrink-0 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-5 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-accent"
              aria-hidden="true"
            >
              <UtensilsCrossed className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold leading-tight tracking-tight text-ink sm:text-lg">
                {restaurantName}
              </h1>
              <p className="truncate font-mono text-[11px] font-medium text-ink-muted">
                /menu/{slug}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Refresh menu PDF"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink shadow-xs hover:border-accent/50 hover:bg-surface-muted hover:shadow-sm sm:px-3"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-accent" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <a
              href={viewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-fx inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-stone-800 hover:shadow-md sm:px-3"
            >
              <span>Open PDF</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-accent/50 hover:bg-surface-muted hover:text-ink hover:shadow-xs"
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
                <div>
                  <p className="font-bold text-amber-950">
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
          className="shrink-0 border-b border-border bg-surface-muted px-4 py-3 sm:px-6"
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

      {/* Full-Height Responsive PDF Embed */}
      <main className="relative min-h-0 w-full flex-1 bg-stone-200/70">
        {isLoading && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-canvas/95 px-6 text-center"
          >
            <Loader2
              className="h-7 w-7 animate-spin text-accent"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-ink">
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
          title={`${restaurantName} Menu PDF`}
          allow="autoplay"
          loading="eager"
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => setIsLoading(false)}
          className="h-full w-full border-0 bg-white"
        />
      </main>
    </div>
  );
}
