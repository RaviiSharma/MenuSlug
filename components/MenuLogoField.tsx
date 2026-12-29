"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus, Link2, RotateCcw, Upload } from "lucide-react";
import { FieldError } from "@/components/ui/FieldError";
import {
  HeaderIconGlyph,
  RestaurantAvatar,
} from "@/components/ui/RestaurantAvatar";
import {
  DEFAULT_HEADER_ICON,
  isHeaderLogoDataUrl,
  MENU_HEADER_ICON_OPTIONS,
  type MenuHeaderIconId,
  validateHeaderLogoInput,
} from "@/lib/header-logo";
import { optimizeLogoFile } from "@/lib/logo-optimizer";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

interface MenuLogoFieldProps {
  restaurantName: string;
  headerIcon: MenuHeaderIconId;
  headerLogo: string | null;
  error?: string;
  onIconChange: (icon: MenuHeaderIconId) => void;
  onLogoChange: (logo: string | null) => void;
  onErrorChange?: (error: string | null) => void;
}

type LogoTab = "icon" | "url" | "upload";

export function MenuLogoField({
  restaurantName,
  headerIcon,
  headerLogo,
  error,
  onIconChange,
  onLogoChange,
  onErrorChange,
}: MenuLogoFieldProps) {
  const initialTab: LogoTab = headerLogo
    ? isHeaderLogoDataUrl(headerLogo)
      ? "upload"
      : "url"
    : "icon";

  const [activeTab, setActiveTab] = useState<LogoTab>(initialTab);
  const [urlDraft, setUrlDraft] = useState(
    headerLogo && !isHeaderLogoDataUrl(headerLogo) ? headerLogo : ""
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const urlInputId = useId();
  const errorId = useId();

  const displayedError = error ?? localError;

  const setFieldError = (msg: string | null) => {
    setLocalError(msg);
    onErrorChange?.(msg);
  };

  const handleSelectIcon = (icon: MenuHeaderIconId) => {
    onIconChange(icon);
    onLogoChange(null);
    setUrlDraft("");
    setFieldError(null);
  };

  const handleUrlChange = (value: string) => {
    setUrlDraft(value);
    const trimmed = value.trim();
    if (!trimmed) {
      onLogoChange(null);
      setFieldError(null);
      return;
    }
    const checked = validateHeaderLogoInput(trimmed);
    if (checked.ok) {
      onLogoChange(checked.value);
      setFieldError(null);
    } else {
      setFieldError(null);
    }
  };

  const handleUrlBlur = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      onLogoChange(null);
      setFieldError(null);
      return;
    }
    const checked = validateHeaderLogoInput(trimmed);
    if (checked.ok) {
      onLogoChange(checked.value);
      setFieldError(null);
    } else {
      onLogoChange(null);
      setFieldError(checked.error);
    }
  };

  const handleFileChange = async (file: File) => {
    setFieldError(null);
    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      setFieldError("Upload a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFieldError("Logo image must be 2 MB or smaller.");
      return;
    }

    setIsOptimizing(true);
    try {
      const optimized = await optimizeLogoFile(file, 256);
      const checked = validateHeaderLogoInput(optimized);
      if (!checked.ok) {
        setFieldError(checked.error);
        return;
      }
      onLogoChange(checked.value);
      setUrlDraft("");
    } catch {
      setFieldError("Could not read that image file. Try another image.");
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleReset = () => {
    onIconChange(DEFAULT_HEADER_ICON);
    onLogoChange(null);
    setUrlDraft("");
    setFieldError(null);
    setActiveTab("icon");
  };

  const hasCustomSelection =
    Boolean(headerLogo) || headerIcon !== DEFAULT_HEADER_ICON;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-canvas/55 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <RestaurantAvatar
            name={restaurantName}
            icon={headerIcon}
            logo={headerLogo}
            size="md"
          />
          <div className="min-w-0">
            <span className="block text-sm font-semibold text-ink">
              Menu Favicon{" "}
              <span className="text-xs font-normal text-ink-muted">
                (Optional)
              </span>
            </span>
            <span className="block text-xs text-ink-muted">
              Shown in the browser tab &amp; URL bar for{" "}
              <code className="font-mono text-[11px]">/menu/&lt;slug&gt;</code>{" "}
              (not the page header).
            </span>
          </div>
        </div>

        {hasCustomSelection && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:border-accent/40 hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      {/* Mini Browser Tab Favicon Preview */}
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted/70 px-2.5 py-1.5 text-[11px] text-ink-muted">
        <span className="shrink-0 font-semibold text-ink-muted">Tab preview:</span>
        <span className="inline-flex max-w-[220px] items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-0.5 shadow-xs">
          <RestaurantAvatar
            name={restaurantName}
            icon={headerIcon}
            logo={headerLogo}
            size="sm"
            className="!h-4 !w-4 !rounded"
          />
          <span className="truncate text-[11px] font-medium text-ink">
            {restaurantName.trim() || "Restaurant"} Menu
          </span>
        </span>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Favicon source"
        className="inline-flex w-full rounded-lg border border-border bg-surface p-0.5 sm:w-auto"
      >
        {(
          [
            { id: "icon", label: "Preset icon", icon: ImagePlus },
            { id: "upload", label: "Upload", icon: Upload },
            { id: "url", label: "Image URL", icon: Link2 },
          ] as const
        ).map(({ id, label, icon: TabIcon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold sm:flex-initial sm:text-xs ${
                active
                  ? "bg-accent-soft text-accent-hover shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <TabIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "icon" && (
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {MENU_HEADER_ICON_OPTIONS.map((opt) => {
            const active = !headerLogo && headerIcon === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                aria-label={`Favicon icon: ${opt.label}`}
                title={opt.label}
                onClick={() => handleSelectIcon(opt.id)}
                className={`flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-lg border p-1.5 text-[10px] font-semibold ${
                  active
                    ? "border-accent bg-accent-soft text-accent ring-1 ring-accent/35"
                    : "border-border bg-surface text-ink-muted hover:border-accent/45 hover:text-ink"
                }`}
              >
                <HeaderIconGlyph icon={opt.id} className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only sm:w-full sm:truncate sm:text-center sm:text-[9px]">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === "upload" && (
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="sr-only"
            aria-label="Upload menu favicon"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileChange(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={isOptimizing}
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink hover:border-accent/60 hover:bg-canvas disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {isOptimizing
              ? "Optimizing image…"
              : headerLogo && isHeaderLogoDataUrl(headerLogo)
                ? "Replace uploaded favicon"
                : "Choose PNG, JPEG, or WebP (max 2 MB)"}
          </button>
        </div>
      )}

      {activeTab === "url" && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={urlInputId} className="text-xs font-medium text-ink-muted">
            Paste a public <code className="font-mono">https://</code> favicon image URL.
            Falls back to your selected icon if unreachable.
          </label>
          <input
            id={urlInputId}
            name="headerLogoUrl"
            type="url"
            value={urlDraft}
            onChange={(e) => handleUrlChange(e.target.value)}
            onBlur={handleUrlBlur}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={Boolean(displayedError)}
            aria-describedby={displayedError ? errorId : undefined}
            placeholder="https://example.com/logo.png"
            className="field-input min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 font-mono text-xs text-ink placeholder:text-stone-400 focus:border-accent sm:min-h-10"
          />
        </div>
      )}

      {displayedError && (
        <div role="alert">
          <FieldError id={errorId} message={displayedError} />
        </div>
      )}
    </div>
  );
}
