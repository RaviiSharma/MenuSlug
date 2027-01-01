"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileText,
  ImageDown,
  Link2,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { MenuLogoField } from "@/components/MenuLogoField";
import { QrCard } from "@/components/QrCard";
import { QrDesignStudio } from "@/components/QrDesignStudio";
import { BrandMark } from "@/components/ui/BrandMark";
import { FieldError } from "@/components/ui/FieldError";
import { RestaurantAvatar } from "@/components/ui/RestaurantAvatar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { buildDriveViewUrl, extractDriveFileId } from "@/lib/drive";
import {
  DEFAULT_HEADER_ICON,
  normalizeHeaderIcon,
  normalizeHeaderLogo,
  type MenuHeaderIconId,
  validateHeaderLogoInput,
} from "@/lib/header-logo";
import type { MenuRecord } from "@/lib/menu-store";
import {
  DEFAULT_QR_DESIGN,
  normalizeQrDesign,
  type QrDesignConfig,
  type QrTemplate,
} from "@/lib/qr-design";
import { downloadStyledQrPng, downloadStyledQrSvg } from "@/lib/qr-export";
import {
  DEFAULT_QR_SIZE,
  DEFAULT_SUBTITLE,
  EXAMPLE_DRIVE_ID,
  getContrastRatio,
  normalizeSlug,
  RESTAURANT_NAME_MAX_LENGTH,
  SLUG_MAX_LENGTH,
  slugify,
  SUBTITLE_MAX_LENGTH,
  TEMPLATE_NAME_MAX_LENGTH,
  validateRestaurantName,
  validateSlug,
} from "@/lib/validation";

interface MenuMakerProps {
  initialMenus: MenuRecord[];
  initialOrigin: string;
  initialTemplates?: QrTemplate[];
  authEnabled?: boolean;
  storageMode?: "mongodb" | "local";
  initialDbError?: string | null;
}

const CUSTOM_TEMPLATES_STORAGE_KEY = "menuslug_custom_templates_v1";

type FieldKey = "restaurantName" | "slug" | "driveInput" | "headerLogo";
type FieldErrors = Partial<Record<FieldKey, string>>;
type ListFilter = "active" | "archived";

interface PreviewPanelProps {
  permanentUrl: string;
  effectiveSlug: string;
  restaurantName: string;
  subtitle: string;
  showLabel: boolean;
  qrDesign: QrDesignConfig;
  copiedSlug: string | null;
  isExportingPng: boolean;
  isSavedActive: boolean;
  unsavedDownloadWarning: boolean;
  onCopyUrl: (slug: string) => void;
  onDownloadPng: () => void;
  onDownloadSvg: () => void;
}

function PreviewPanel({
  permanentUrl,
  effectiveSlug,
  restaurantName,
  subtitle,
  showLabel,
  qrDesign,
  copiedSlug,
  isExportingPng,
  isSavedActive,
  unsavedDownloadWarning,
  onCopyUrl,
  onDownloadPng,
  onDownloadSvg,
}: PreviewPanelProps) {
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-ink">Live QR Preview</h2>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
            ECC: {qrDesign.eccLevel}
          </span>
          {qrDesign.transparentBackground && (
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent-hover">
              Transparent
            </span>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-[radial-gradient(#e5ddd1_1.2px,transparent_1.2px)] [background-size:14px_14px] px-3 py-5 sm:px-5">
        <QrCard
          value={permanentUrl}
          restaurantName={restaurantName}
          subtitle={subtitle}
          showLabel={showLabel}
          design={qrDesign}
        />
      </div>

      <div className="mt-5 rounded-xl border border-border bg-canvas p-3">
        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          <Link2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Permanent Menu URL
        </p>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate font-mono text-xs font-medium text-ink">
            {permanentUrl}
          </code>
          <button
            type="button"
            onClick={() => onCopyUrl(effectiveSlug)}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent/50 hover:bg-surface-muted hover:shadow-xs"
          >
            {copiedSlug === effectiveSlug ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-emerald-700"
                  aria-hidden="true"
                />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onDownloadPng}
          disabled={isExportingPng}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-ink px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-stone-800 hover:shadow-md disabled:opacity-60"
        >
          {isExportingPng ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          PNG
        </button>
        <button
          type="button"
          onClick={onDownloadSvg}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-bold text-ink shadow-xs hover:border-accent/50 hover:bg-surface-muted hover:shadow-sm"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          SVG
        </button>
      </div>

      <p className="mt-3 text-center text-[11px] text-ink-muted">
        Exports include a <strong>4-module white quiet zone</strong> at 1280px+
        print quality.
      </p>

      {/* Compact Print Checklist */}
      <div className="mt-3.5 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-[11px] leading-relaxed text-amber-950">
        <p className="font-bold text-ink">Print &amp; scan checklist</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
          <li>
            Minimum size <strong className="text-ink">2.5 × 2.5 cm</strong>{" "}
            (table tents: <strong className="text-ink">5 × 5 cm+</strong>)
          </li>
          <li>
            Keep the <strong className="text-ink">white quiet zone</strong>{" "}
            clear on all four sides
            {qrDesign.transparentBackground
              ? " (place transparent QR on a crisp white surface)"
              : ""}
          </li>
          <li>
            Choose a <strong className="text-ink">matte finish</strong> instead
            of glossy lamination to prevent light/flash glare
          </li>
        </ul>
      </div>

      {!isSavedActive && (
        <div
          role={unsavedDownloadWarning ? "alert" : "status"}
          className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs text-amber-950"
        >
          {unsavedDownloadWarning ? (
            <strong>
              Not saved yet! Tap Save &amp; Publish Menu first, or tap download
              again to export this draft anyway.
            </strong>
          ) : (
            <>
              Tap <strong>Save &amp; Publish Menu</strong> so{" "}
              <code className="font-mono">/menu/{effectiveSlug}</code> works
              when guests scan this QR code.
            </>
          )}
        </div>
      )}
    </>
  );
}

export function MenuMaker({
  initialMenus,
  initialOrigin,
  initialTemplates = [],
  authEnabled = false,
  storageMode = "local",
  initialDbError = null,
}: MenuMakerProps) {
  const router = useRouter();
  const activeInitial = initialMenus.find((m) => m.status !== "archived");

  const [menus, setMenus] = useState<MenuRecord[]>(initialMenus);
  const [origin, setOrigin] = useState<string>(initialOrigin);
  const [listFilter, setListFilter] = useState<ListFilter>("active");

  // Track which existing live slug is explicitly being edited (null = create mode!)
  const [editingSlug, setEditingSlug] = useState<string | null>(
    activeInitial?.slug ?? null
  );

  // Form fields
  const [restaurantName, setRestaurantName] = useState(
    activeInitial?.restaurantName ?? "Royal Spice"
  );
  const [slug, setSlug] = useState(activeInitial?.slug ?? "royal-spice");
  const [slugLocked, setSlugLocked] = useState(Boolean(activeInitial));
  const [driveInput, setDriveInput] = useState(
    activeInitial?.driveUrl ?? buildDriveViewUrl(EXAMPLE_DRIVE_ID)
  );
  const [showLabel, setShowLabel] = useState(activeInitial?.showLabel ?? true);
  const [subtitle, setSubtitle] = useState(
    activeInitial?.subtitle ?? DEFAULT_SUBTITLE
  );
  const [headerIcon, setHeaderIcon] = useState<MenuHeaderIconId>(() =>
    normalizeHeaderIcon(activeInitial?.headerIcon)
  );
  const [headerLogo, setHeaderLogo] = useState<string | null>(() =>
    normalizeHeaderLogo(activeInitial?.headerLogo)
  );
  const [qrDesign, setQrDesign] = useState<QrDesignConfig>(() =>
    normalizeQrDesign(activeInitial?.qrDesign, {
      qrColor: activeInitial?.qrColor,
      qrBgColor: activeInitial?.qrBgColor,
    })
  );

  // Custom saved templates (synced via MongoDB Atlas when connected, localStorage fallback)
  const [customTemplates, setCustomTemplates] =
    useState<QrTemplate[]>(initialTemplates);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");

  // Interaction & feedback state
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingEditSlug, setIsLoadingEditSlug] = useState<string | null>(
    null
  );
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [unsavedDownloadWarnedSlug, setUnsavedDownloadWarnedSlug] = useState<
    string | null
  >(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(
    initialDbError ? { type: "error", text: initialDbError } : null
  );
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [pendingActionSlug, setPendingActionSlug] = useState<string | null>(
    null
  );
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const mobileDialogRef = useRef<HTMLDialogElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const slugInputRef = useRef<HTMLInputElement | null>(null);
  const driveInputRef = useRef<HTMLInputElement | null>(null);

  const headingId = useId();
  const nameId = useId();
  const slugId = useId();
  const driveId = useId();
  const subtitleId = useId();
  const showLabelId = useId();

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Keep server-provided NEXT_PUBLIC_APP_URL if pinned; only replace localhost fallback
    if (initialOrigin.includes("localhost") || initialOrigin.includes("127.0.0.1")) {
      setOrigin(window.location.origin);
    }

    if (initialTemplates.length === 0 && storageMode === "local") {
      try {
        const stored = window.localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
        if (stored) {
          const parsed: unknown = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setCustomTemplates(
              parsed
                .filter(
                  (t): t is Record<string, unknown> =>
                    Boolean(t) &&
                    typeof t === "object" &&
                    typeof (t as Record<string, unknown>).id === "string" &&
                    typeof (t as Record<string, unknown>).name === "string"
                )
                .map((t) => ({
                  id: String(t.id),
                  name: String(t.name),
                  description:
                    typeof t.description === "string" ? t.description : "",
                  design: normalizeQrDesign(t.design),
                }))
            );
          }
        }
      } catch {
        // Ignore restricted storage errors
      }
    }
  }, [initialOrigin, initialTemplates.length, storageMode]);

  const persistLocalTemplates = (next: QrTemplate[]) => {
    setCustomTemplates(next);
    try {
      window.localStorage.setItem(
        CUSTOM_TEMPLATES_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // Ignore quota errors
    }
  };

  const handleDeleteCustomTemplate = async (id: string) => {
    if (storageMode === "mongodb") {
      try {
        const res = await fetch(`/api/templates?id=${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          setStatusMessage({
            type: "error",
            text: "Could not delete template from database.",
          });
          return;
        }
        setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
      } catch {
        setStatusMessage({
          type: "error",
          text: "Network error deleting template.",
        });
      }
      return;
    }
    persistLocalTemplates(customTemplates.filter((t) => t.id !== id));
  };

  const extractedFileId = useMemo(
    () => extractDriveFileId(driveInput),
    [driveInput]
  );

  const normalizedSlug = normalizeSlug(slug);
  const effectiveSlug = normalizedSlug || "your-menu";
  const permanentUrl = `${origin}/menu/${effectiveSlug}`;

  const contrastRatio = useMemo(() => {
    const fg = qrDesign.dotColor.gradient.enabled
      ? qrDesign.dotColor.gradient.startColor
      : qrDesign.dotColor.color;
    const bg = qrDesign.transparentBackground
      ? "#ffffff"
      : qrDesign.bgColor.gradient.enabled
        ? qrDesign.bgColor.gradient.startColor
        : qrDesign.bgColor.color;
    return getContrastRatio(fg, bg);
  }, [qrDesign]);
  const hasLowContrast = !qrDesign.transparentBackground && contrastRatio < 3;

  const isSavedActive = useMemo(
    () =>
      menus.some(
        (item) => item.slug === normalizedSlug && item.status !== "archived"
      ),
    [menus, normalizedSlug]
  );

  const activeMenus = useMemo(
    () => menus.filter((m) => m.status !== "archived"),
    [menus]
  );
  const archivedMenus = useMemo(
    () => menus.filter((m) => m.status === "archived"),
    [menus]
  );
  const visibleMenus = listFilter === "active" ? activeMenus : archivedMenus;

  const driveIdUsageMap = useMemo(() => {
    const map = new Map<string, MenuRecord[]>();
    for (const item of activeMenus) {
      const existing = map.get(item.driveFileId);
      if (existing) {
        existing.push(item);
      } else {
        map.set(item.driveFileId, [item]);
      }
    }
    return map;
  }, [activeMenus]);

  const sharedDriveMenus = useMemo(() => {
    if (!extractedFileId) return [];
    const linked = driveIdUsageMap.get(extractedFileId) ?? [];
    return linked.filter((item) => item.slug !== editingSlug);
  }, [driveIdUsageMap, extractedFileId, editingSlug]);

  const validateSingleField = (key: FieldKey, value: string): string | null => {
    if (key === "restaurantName") return validateRestaurantName(value);
    if (key === "slug") return validateSlug(value);
    if (key === "headerLogo") {
      const checked = validateHeaderLogoInput(value);
      return checked.ok ? null : checked.error;
    }
    if (!value.trim()) return "Paste a Google Drive share URL or file ID.";
    if (!extractDriveFileId(value)) {
      return "Could not find a Drive file ID. Paste a /file/d/<ID>/view link or raw file ID.";
    }
    return null;
  };

  const clearFieldError = (key: FieldKey) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleNameChange = (value: string) => {
    setRestaurantName(value);
    clearFieldError("restaurantName");
    if (!slugLocked && !editingSlug) {
      setSlug(slugify(value));
      clearFieldError("slug");
    }
  };

  const handleSlugChange = (value: string) => {
    if (editingSlug) return;
    setSlugLocked(true);
    const cleaned = value
      .toLowerCase()
      .replace(/[^a-z0-9-\s]/g, "")
      .replace(/\s+/g, "-");
    setSlug(cleaned);
    setUnsavedDownloadWarnedSlug(null);
    clearFieldError("slug");
  };

  const handleDriveInputChange = (value: string) => {
    setDriveInput(value);
    clearFieldError("driveInput");
  };

  const handleBlur = (key: FieldKey, value: string) => {
    const err = validateSingleField(key, value);
    setErrors((prev) => {
      if (!err) {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: err };
    });
  };

  const handleStartNew = () => {
    setEditingSlug(null);
    setRestaurantName("");
    setSlug("");
    setSlugLocked(false);
    setDriveInput("");
    setShowLabel(true);
    setSubtitle(DEFAULT_SUBTITLE);
    setHeaderIcon(DEFAULT_HEADER_ICON);
    setHeaderLogo(null);
    setQrDesign(normalizeQrDesign(DEFAULT_QR_DESIGN));
    setSaveAsTemplate(false);
    setTemplateName("");
    setUnsavedDownloadWarnedSlug(null);
    setErrors({});
    setStatusMessage(null);
    nameInputRef.current?.focus();
  };

  const handleLoadMenu = async (menu: MenuRecord) => {
    let hydratedMenu = menu;
    // Fetch full record (including custom logo binary) when list response omitted it
    if (
      ((menu.hasCustomLogo && !menu.qrDesign?.customLogoDataUrl) ||
        (menu.hasHeaderLogo && !menu.headerLogo)) &&
      storageMode === "mongodb"
    ) {
      setIsLoadingEditSlug(menu.slug);
      try {
        const res = await fetch(`/api/menus/${encodeURIComponent(menu.slug)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.menu) hydratedMenu = data.menu as MenuRecord;
        }
      } catch {
        // Proceed with non-logo fields safely
      } finally {
        setIsLoadingEditSlug(null);
      }
    }

    setEditingSlug(hydratedMenu.slug);
    setRestaurantName(hydratedMenu.restaurantName);
    setSlug(hydratedMenu.slug);
    setSlugLocked(true);
    setDriveInput(
      hydratedMenu.driveUrl || buildDriveViewUrl(hydratedMenu.driveFileId)
    );
    setShowLabel(hydratedMenu.showLabel);
    setSubtitle(hydratedMenu.subtitle);
    setHeaderIcon(normalizeHeaderIcon(hydratedMenu.headerIcon));
    setHeaderLogo(normalizeHeaderLogo(hydratedMenu.headerLogo));
    setQrDesign(
      normalizeQrDesign(hydratedMenu.qrDesign, {
        qrColor: hydratedMenu.qrColor,
        qrBgColor: hydratedMenu.qrBgColor,
      })
    );
    setUnsavedDownloadWarnedSlug(null);
    setErrors({});
    setStatusMessage({
      type: "success",
      text: `Loaded "${hydratedMenu.restaurantName}" (/menu/${hydratedMenu.slug}) for editing. Slug is locked so printed QR codes stay valid.`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    const nextErrors: FieldErrors = {};
    const nameErr = validateSingleField("restaurantName", restaurantName);
    const slugErr = validateSingleField("slug", slug);
    const driveErr = validateSingleField("driveInput", driveInput);
    const headerLogoErr = validateSingleField("headerLogo", headerLogo ?? "");

    if (nameErr) nextErrors.restaurantName = nameErr;
    if (slugErr) nextErrors.slug = slugErr;
    if (driveErr) nextErrors.driveInput = driveErr;
    if (headerLogoErr) nextErrors.headerLogo = headerLogoErr;

    setErrors(nextErrors);

    if (nameErr) {
      nameInputRef.current?.focus();
      return;
    }
    if (slugErr) {
      slugInputRef.current?.focus();
      return;
    }
    if (driveErr) {
      driveInputRef.current?.focus();
      return;
    }
    if (headerLogoErr) {
      return;
    }

    setIsSaving(true);
    try {
      const targetUrl = editingSlug
        ? `/api/menus/${encodeURIComponent(editingSlug)}`
        : "/api/menus";
      const method = editingSlug ? "PUT" : "POST";

      const response = await fetch(targetUrl, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName: restaurantName.trim(),
          slug: normalizedSlug,
          driveInput: driveInput.trim(),
          qrColor: qrDesign.dotColor.color,
          qrBgColor: qrDesign.bgColor.color,
          qrSize: DEFAULT_QR_SIZE,
          showLabel,
          subtitle: subtitle.trim(),
          qrDesign,
          headerIcon,
          headerLogo,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        if (
          data.field &&
          ["restaurantName", "slug", "driveInput", "headerLogo"].includes(data.field)
        ) {
          setErrors({ [data.field]: data.error });
          if (data.field === "slug") slugInputRef.current?.focus();
        }
        setStatusMessage({
          type: "error",
          text: data.error || "Could not save menu.",
        });
        return;
      }

      const savedMenu = data.menu as MenuRecord;
      setEditingSlug(savedMenu.slug);
      setSlugLocked(true);
      setDriveInput(savedMenu.driveUrl);
      setUnsavedDownloadWarnedSlug(null);
      setMenus((prev) => [
        savedMenu,
        ...prev.filter((item) => item.slug !== savedMenu.slug),
      ]);

      let savedTplNote = "";
      if (saveAsTemplate) {
        const label = (templateName.trim() || `${restaurantName.trim()} Style`).slice(
          0,
          TEMPLATE_NAME_MAX_LENGTH
        );
        const description = `${qrDesign.frame === "none" ? "Frameless" : qrDesign.frame} · ${qrDesign.dotStyle}`;

        if (storageMode === "mongodb") {
          try {
            const tplRes = await fetch("/api/templates", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name: label, description, design: qrDesign }),
            });
            if (tplRes.ok) {
              const tplData = await tplRes.json();
              if (tplData.template) {
                setCustomTemplates((prev) => [tplData.template as QrTemplate, ...prev]);
                savedTplNote = ` Saved "${label}" to Templates.`;
              }
            }
          } catch {
            // Non-blocking template save failure
          }
        } else {
          const newTemplate: QrTemplate = {
            id: `custom-${Date.now()}`,
            name: label,
            description,
            design: normalizeQrDesign(qrDesign),
          };
          persistLocalTemplates([newTemplate, ...customTemplates].slice(0, 12));
          savedTplNote = ` Saved "${newTemplate.name}" to Templates.`;
        }
        setSaveAsTemplate(false);
        setTemplateName("");
      }

      setStatusMessage({
        type: "success",
        text: data.created
          ? `Published "${savedMenu.restaurantName}" at /menu/${savedMenu.slug}.${savedTplNote}`
          : `Updated "${savedMenu.restaurantName}" (/menu/${savedMenu.slug}). Existing printed QR codes stay valid.${savedTplNote}`,
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while saving. Check your connection and try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyUrl = async (targetSlug: string) => {
    const url = `${origin}/menu/${targetSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(targetSlug);
      setTimeout(() => {
        setCopiedSlug((prev) => (prev === targetSlug ? null : prev));
      }, 2000);
    } catch {
      setStatusMessage({
        type: "error",
        text: `Copy failed. Select and copy manually: ${url}`,
      });
    }
  };

  const handleArchiveMenu = async (targetSlug: string) => {
    setBusySlug(targetSlug);
    try {
      const response = await fetch(
        `/api/menus/${encodeURIComponent(targetSlug)}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setStatusMessage({
          type: "error",
          text: data.error || "Could not archive menu.",
        });
        return;
      }
      setMenus((prev) =>
        prev.map((item) =>
          item.slug === targetSlug
            ? {
                ...item,
                status: "archived",
                archivedAt: new Date().toISOString(),
              }
            : item
        )
      );
      if (editingSlug === targetSlug) {
        setEditingSlug(null);
      }
      setPendingActionSlug(null);
      setStatusMessage({
        type: "success",
        text: `Archived /menu/${targetSlug}. You can restore it anytime from the Archived tab.`,
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while archiving menu.",
      });
    } finally {
      setBusySlug(null);
    }
  };

  const handleRestoreMenu = async (targetSlug: string) => {
    setBusySlug(targetSlug);
    try {
      const response = await fetch(
        `/api/menus/${encodeURIComponent(targetSlug)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "restore" }),
        }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setStatusMessage({
          type: "error",
          text: data.error || "Could not restore menu.",
        });
        return;
      }
      setMenus((prev) =>
        prev.map((item) =>
          item.slug === targetSlug
            ? { ...item, status: "active", archivedAt: null }
            : item
        )
      );
      setStatusMessage({
        type: "success",
        text: `Restored /menu/${targetSlug}. Its printed QR code is live again.`,
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while restoring menu.",
      });
    } finally {
      setBusySlug(null);
    }
  };

  const handlePermanentDelete = async (targetSlug: string) => {
    setBusySlug(targetSlug);
    try {
      const response = await fetch(
        `/api/menus/${encodeURIComponent(targetSlug)}?permanent=true`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setStatusMessage({
          type: "error",
          text: data.error || "Could not permanently delete menu.",
        });
        return;
      }
      setMenus((prev) => prev.filter((item) => item.slug !== targetSlug));
      setPendingActionSlug(null);
      setStatusMessage({
        type: "success",
        text: `Permanently deleted /menu/${targetSlug}.`,
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while deleting menu.",
      });
    } finally {
      setBusySlug(null);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  const getExportOptions = () => ({
    value: permanentUrl,
    design: qrDesign,
    restaurantName: restaurantName.trim() || "Restaurant Menu",
    subtitle,
    showLabel,
    slug: effectiveSlug,
  });

  const confirmDownloadAllowed = (): boolean => {
    if (isSavedActive) return true;
    if (unsavedDownloadWarnedSlug === effectiveSlug) {
      setUnsavedDownloadWarnedSlug(null);
      return true;
    }
    setUnsavedDownloadWarnedSlug(effectiveSlug);
    return false;
  };

  const handleDownloadSvg = () => {
    if (!confirmDownloadAllowed()) return;
    downloadStyledQrSvg(getExportOptions());
  };

  const handleDownloadPng = async () => {
    if (!confirmDownloadAllowed()) return;
    setIsExportingPng(true);
    try {
      await downloadStyledQrPng(getExportOptions());
    } catch {
      setStatusMessage({
        type: "error",
        text: "Failed to generate PNG image. Try downloading SVG instead.",
      });
    } finally {
      setIsExportingPng(false);
    }
  };

  const openMobilePreview = () => {
    setMobilePreviewOpen(true);
    mobileDialogRef.current?.showModal();
  };

  const closeMobilePreview = () => {
    mobileDialogRef.current?.close();
    setMobilePreviewOpen(false);
  };

  const sharedPreviewProps: PreviewPanelProps = {
    permanentUrl,
    effectiveSlug,
    restaurantName,
    subtitle,
    showLabel,
    qrDesign,
    copiedSlug,
    isExportingPng,
    isSavedActive,
    unsavedDownloadWarning:
      !isSavedActive && unsavedDownloadWarnedSlug === effectiveSlug,
    onCopyUrl: handleCopyUrl,
    onDownloadPng: handleDownloadPng,
    onDownloadSvg: handleDownloadSvg,
  };

  return (
    <div className="min-h-dvh bg-canvas pb-24 lg:pb-0">
      <a
        href="#maker-form"
        className="visually-hidden rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to menu builder
      </a>

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark />

          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-muted md:inline-flex">
              <Database className="h-3 w-3 text-accent" aria-hidden="true" />
              {storageMode === "mongodb" ? "MongoDB Atlas" : "Local JSON"}
            </span>
            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-muted sm:inline-flex">
              <ShieldCheck
                className="h-3.5 w-3.5 text-accent"
                aria-hidden="true"
              />
              Zero QR API fees
            </span>
            <button
              type="button"
              onClick={handleStartNew}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-xs hover:border-accent/50 hover:bg-surface-muted hover:shadow-sm"
            >
              <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span className="hidden sm:inline">New Menu</span>
              <span className="sm:hidden">New</span>
            </button>
            {authEnabled && (
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-danger"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:pb-16 lg:pt-10">
        {/* Hero Intro */}
        <section className="mb-7 max-w-2xl sm:mb-8">
          <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent-hover">
            Permanent Google Drive QR Menus
          </span>
          <h1
            className="font-extrabold tracking-tight text-ink"
            style={{
              fontSize: "clamp(1.65rem, 1.3rem + 1.5vw, 2.5rem)",
              lineHeight: 1.15,
            }}
          >
            Print your QR code once. Update your menu forever.
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-muted sm:mt-3 sm:text-base">
            Give every restaurant its own permanent slug URL backed by Google
            Drive PDFs. Customize frames, dots, gradients, and logos on phone or
            desktop—each downloaded QR permanently opens that exact restaurant.
          </p>
        </section>

        {/* Two-column Responsive Studio Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Left Column: Details Form + Full QR Design Studio */}
          <form
            id="maker-form"
            aria-labelledby={headingId}
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 lg:col-span-7 lg:space-y-6"
          >
            {/* Card 1: Menu Content */}
            <div className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_16px_rgba(28,25,23,0.04)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
                <h2 id={headingId} className="text-lg font-bold text-ink">
                  1. Menu Content
                </h2>
                {editingSlug ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-hover">
                    Editing /menu/{editingSlug} (slug locked)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Creating new restaurant
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                {/* Restaurant Name */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={nameId}
                    className="text-sm font-semibold text-ink"
                  >
                    Restaurant Name{" "}
                    <span aria-hidden="true" className="text-danger">
                      *
                    </span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id={nameId}
                    name="restaurantName"
                    type="text"
                    required
                    maxLength={RESTAURANT_NAME_MAX_LENGTH}
                    value={restaurantName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    onBlur={(e) => handleBlur("restaurantName", e.target.value)}
                    aria-invalid={Boolean(errors.restaurantName)}
                    aria-describedby={
                      errors.restaurantName ? `${nameId}-error` : undefined
                    }
                    placeholder="e.g. Borcelle Restaurant"
                    className="field-input min-h-12 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-ink placeholder:text-stone-400 transition focus:border-accent"
                  />
                  {errors.restaurantName && (
                    <FieldError
                      id={`${nameId}-error`}
                      message={errors.restaurantName}
                    />
                  )}
                </div>

                {/* URL Slug */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={slugId}
                      className="text-sm font-semibold text-ink"
                    >
                      URL Slug{" "}
                      <span aria-hidden="true" className="text-danger">
                        *
                      </span>
                    </label>
                    {!editingSlug && slugLocked && restaurantName.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setSlugLocked(false);
                          setSlug(slugify(restaurantName));
                          clearFieldError("slug");
                        }}
                        className="text-xs font-semibold text-accent hover:text-accent-hover hover:underline"
                      >
                        Auto-fill
                      </button>
                    )}
                  </div>
                  <div
                    className={`flex min-h-12 w-full items-stretch overflow-hidden rounded-xl border border-border-strong transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 ${
                      editingSlug ? "bg-surface-muted/60" : "bg-surface"
                    }`}
                  >
                    <span className="inline-flex shrink-0 select-none items-center border-r border-border bg-surface-muted px-2.5 font-mono text-xs text-ink-muted">
                      /menu/
                    </span>
                    <input
                      ref={slugInputRef}
                      id={slugId}
                      name="slug"
                      type="text"
                      required
                      readOnly={Boolean(editingSlug)}
                      maxLength={SLUG_MAX_LENGTH}
                      value={slug}
                      onChange={(e) => handleSlugChange(e.target.value)}
                      onBlur={(e) => handleBlur("slug", e.target.value)}
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-invalid={Boolean(errors.slug)}
                      aria-describedby={
                        errors.slug ? `${slugId}-error` : undefined
                      }
                      placeholder="borcelle-restaurant"
                      className={`w-full min-w-0 bg-transparent px-3 py-2.5 font-mono text-sm placeholder:text-stone-400 focus:outline-none ${
                        editingSlug ? "cursor-not-allowed text-ink-muted" : "text-ink"
                      }`}
                    />
                  </div>
                  {errors.slug && (
                    <FieldError id={`${slugId}-error`} message={errors.slug} />
                  )}
                </div>
              </div>

              {/* Google Drive Share URL or File ID */}
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={driveId}
                    className="text-sm font-semibold text-ink"
                  >
                    Google Drive Share URL or File ID{" "}
                    <span aria-hidden="true" className="text-danger">
                      *
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      handleDriveInputChange(
                        buildDriveViewUrl(EXAMPLE_DRIVE_ID)
                      )
                    }
                    className="text-xs font-semibold text-accent hover:text-accent-hover hover:underline"
                  >
                    Use example PDF
                  </button>
                </div>
                <span id={`${driveId}-hint`} className="text-xs text-ink-muted">
                  Accepts any{" "}
                  <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px]">
                    /file/d/&lt;ID&gt;/view
                  </code>{" "}
                  link,{" "}
                  <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px]">
                    ?id=
                  </code>{" "}
                  link, or raw File ID.
                </span>
                <input
                  ref={driveInputRef}
                  id={driveId}
                  name="driveInput"
                  type="text"
                  required
                  value={driveInput}
                  onChange={(e) => handleDriveInputChange(e.target.value)}
                  onBlur={(e) => handleBlur("driveInput", e.target.value)}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.driveInput)}
                  aria-describedby={
                    errors.driveInput
                      ? `${driveId}-hint ${driveId}-error`
                      : `${driveId}-hint`
                  }
                  placeholder="https://drive.google.com/file/d/1EBdXDuZ.../view"
                  className="field-input min-h-12 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 font-mono text-sm text-ink placeholder:text-stone-400 transition focus:border-accent"
                />
                {errors.driveInput ? (
                  <FieldError
                    id={`${driveId}-error`}
                    message={errors.driveInput}
                  />
                ) : extractedFileId ? (
                  <div className="mt-1 flex flex-col gap-2">
                    <StatusBanner tone="success" role="status" className="py-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-semibold">File ID extracted:</span>
                        <code className="break-all font-mono text-[11px] font-medium">
                          {extractedFileId}
                        </code>
                      </div>
                    </StatusBanner>
                    {sharedDriveMenus.length > 0 && (
                      <StatusBanner tone="warning" role="alert" className="py-2.5">
                        <p className="text-xs leading-relaxed">
                          <strong>Shared Google Drive PDF:</strong> This File ID is
                          already linked to{" "}
                          {sharedDriveMenus.map((m, idx) => (
                            <span key={m.slug}>
                              {idx > 0 ? ", " : ""}
                              <strong>{m.restaurantName}</strong> (
                              <code className="font-mono text-[11px]">
                                /menu/{m.slug}
                              </code>
                              )
                            </span>
                          ))}
                          . Updating it via <strong>Manage versions</strong> will
                          update all linked menus together. Upload a separate copy
                          in Google Drive if each menu should update independently.
                        </p>
                      </StatusBanner>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Optional Menu Favicon (Browser Tab & URL Bar Icon) */}
              <MenuLogoField
                restaurantName={restaurantName}
                headerIcon={headerIcon}
                headerLogo={headerLogo}
                error={errors.headerLogo}
                onIconChange={setHeaderIcon}
                onLogoChange={(nextLogo) => {
                  setHeaderLogo(nextLogo);
                  clearFieldError("headerLogo");
                }}
                onErrorChange={(errMsg) => {
                  setErrors((prev) => {
                    if (!errMsg) {
                      if (!prev.headerLogo) return prev;
                      const next = { ...prev };
                      delete next.headerLogo;
                      return next;
                    }
                    return { ...prev, headerLogo: errMsg };
                  });
                }}
              />

              {/* Card Header & Caption Toggle */}
              <div className="flex flex-col gap-2.5 border-t border-border pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor={showLabelId}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-ink select-none"
                >
                  <input
                    id={showLabelId}
                    type="checkbox"
                    checked={showLabel}
                    onChange={(e) => setShowLabel(e.target.checked)}
                    className="h-4 w-4 rounded accent-accent"
                  />
                  Show restaurant name &amp; caption
                </label>

                {showLabel && (
                  <div className="sm:w-60">
                    <label htmlFor={subtitleId} className="sr-only">
                      Caption under QR code
                    </label>
                    <input
                      id={subtitleId}
                      type="text"
                      maxLength={SUBTITLE_MAX_LENGTH}
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Scan to view our latest menu"
                      className="min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-stone-400 sm:min-h-9 sm:text-xs"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Card 2: Full QR Design Studio */}
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_16px_rgba(28,25,23,0.04)] sm:p-6">
              <QrDesignStudio
                design={qrDesign}
                onChange={setQrDesign}
                previewValue={permanentUrl}
                customTemplates={customTemplates}
                onDeleteCustomTemplate={handleDeleteCustomTemplate}
                saveAsTemplate={saveAsTemplate}
                onSaveAsTemplateChange={setSaveAsTemplate}
                templateName={templateName}
                onTemplateNameChange={setTemplateName}
              />
            </div>

            {hasLowContrast && (
              <StatusBanner tone="warning">
                <p className="text-xs font-medium">
                  Low dot/background contrast ({contrastRatio.toFixed(1)}:1).
                  Increase contrast for fast phone scanning in dim restaurant
                  lighting.
                </p>
              </StatusBanner>
            )}

            <div aria-live="polite">
              {statusMessage && (
                <StatusBanner tone={statusMessage.type}>
                  <span className="font-medium">{statusMessage.text}</span>
                </StatusBanner>
              )}
            </div>

            {/* Submit Actions */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-accent-hover hover:shadow-md hover:shadow-amber-900/20 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
              >
                {isSaving ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Saving…
                  </>
                ) : editingSlug ? (
                  <>
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Update Menu
                  </>
                ) : (
                  <>
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    Save &amp; Publish Menu
                  </>
                )}
              </button>

              {isSavedActive && (
                <Link
                  href={`/menu/${effectiveSlug}`}
                  className="btn-fx inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:border-accent/50 hover:bg-surface-muted hover:shadow-sm sm:w-auto sm:text-sm"
                >
                  Open Live Menu
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </form>

          {/* Right Column: Desktop Sticky Live Preview */}
          <aside className="hidden lg:sticky lg:top-20 lg:col-span-5 lg:block">
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-[0_2px_16px_rgba(28,25,23,0.04)]">
              <PreviewPanel {...sharedPreviewProps} />
            </div>
          </aside>
        </div>

        {/* Saved Menus List (Active & Archived tabs) */}
        <section
          aria-labelledby="saved-menus-heading"
          className="mt-10 rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_16px_rgba(28,25,23,0.04)] sm:mt-12 sm:p-7"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="saved-menus-heading"
                className="text-lg font-bold text-ink"
              >
                Saved Menus
              </h2>
              <p className="text-sm text-ink-muted">
                {storageMode === "mongodb"
                  ? "Synced securely to MongoDB Atlas — archived menus can be restored anytime."
                  : "Zero-DB static mode (data/menus.json) — add or edit menus locally and git push to publish on Vercel."}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter saved menus"
              className="inline-flex rounded-xl border border-border bg-canvas p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={listFilter === "active"}
                onClick={() => {
                  setListFilter("active");
                  setPendingActionSlug(null);
                }}
                className={`rounded-lg px-3 py-1 text-xs font-bold ${
                  listFilter === "active"
                    ? "bg-surface text-accent shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Active ({activeMenus.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={listFilter === "archived"}
                onClick={() => {
                  setListFilter("archived");
                  setPendingActionSlug(null);
                }}
                className={`rounded-lg px-3 py-1 text-xs font-bold ${
                  listFilter === "archived"
                    ? "bg-surface text-accent shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Archived ({archivedMenus.length})
              </button>
            </div>
          </div>

          {visibleMenus.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-canvas/50 px-6 py-10 text-center">
              <FileText
                className="mx-auto mb-2 h-8 w-8 text-stone-400"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-ink">
                {listFilter === "active"
                  ? "No menus published yet"
                  : "No archived menus"}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {listFilter === "active"
                  ? "Fill in the form above and tap Save & Publish Menu to create your first QR slug."
                  : "Menus you archive appear here and can be restored with one tap."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {visibleMenus.map((menu) => {
                const sharedWith =
                  listFilter === "active"
                    ? (driveIdUsageMap.get(menu.driveFileId) ?? []).filter(
                        (item) => item.slug !== menu.slug
                      )
                    : [];
                return (
                <li
                  key={menu.slug}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <RestaurantAvatar
                      name={menu.restaurantName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="max-w-full truncate text-sm font-bold text-ink sm:text-base">
                          {menu.restaurantName}
                        </span>
                        <code className="max-w-full truncate rounded-md bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-accent-hover sm:text-xs">
                          /menu/{menu.slug}
                        </code>
                        {sharedWith.length > 0 && (
                          <span
                            title={`Shares Drive PDF with ${sharedWith.map((m) => `/menu/${m.slug}`).join(", ")}`}
                            className="inline-flex shrink-0 items-center rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900"
                          >
                            Shared PDF
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted sm:text-xs">
                        Drive ID: {menu.driveFileId}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {listFilter === "active" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLoadMenu(menu)}
                          disabled={isLoadingEditSlug === menu.slug}
                          aria-label={`Edit ${menu.restaurantName}`}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent/50 hover:bg-surface-muted hover:shadow-xs"
                        >
                          {isLoadingEditSlug === menu.slug ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          )}
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyUrl(menu.slug)}
                          aria-label={`Copy URL for ${menu.restaurantName}`}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent/50 hover:bg-surface-muted hover:shadow-xs"
                        >
                          {copiedSlug === menu.slug ? (
                            <>
                              <Check
                                className="h-3 w-3 text-emerald-700"
                                aria-hidden="true"
                              />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              Copy URL
                            </>
                          )}
                        </button>

                        <Link
                          href={`/menu/${menu.slug}`}
                          aria-label={`Open ${menu.restaurantName} menu`}
                          className="btn-fx inline-flex min-h-8 items-center gap-1 rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white hover:bg-stone-800 hover:shadow-sm"
                        >
                          View
                          <ExternalLink
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        </Link>

                        {pendingActionSlug === menu.slug ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleArchiveMenu(menu.slug)}
                              disabled={busySlug === menu.slug}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-danger px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800 hover:shadow-sm disabled:opacity-60"
                            >
                              {busySlug === menu.slug ? "…" : "Archive"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingActionSlug(null)}
                              className="inline-flex min-h-8 items-center rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-muted"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingActionSlug(menu.slug)}
                            aria-label={`Archive ${menu.restaurantName}`}
                            title="Archive menu (reversible)"
                            className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-border bg-surface p-1.5 text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-danger hover:shadow-xs"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRestoreMenu(menu.slug)}
                          disabled={busySlug === menu.slug}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Restore
                        </button>

                        {pendingActionSlug === menu.slug ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handlePermanentDelete(menu.slug)}
                              disabled={busySlug === menu.slug}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-danger px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                            >
                              {busySlug === menu.slug ? "…" : "Delete Forever"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingActionSlug(null)}
                              className="inline-flex min-h-8 items-center rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-muted"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingActionSlug(menu.slug)}
                            aria-label={`Permanently delete ${menu.restaurantName}`}
                            className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-border bg-surface p-1.5 text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Print & Scanning Best Practices Card */}
        <section
          aria-labelledby="print-guide-heading"
          className="mt-8 rounded-2xl border border-border bg-surface p-4 shadow-[0_2px_16px_rgba(28,25,23,0.04)] sm:p-6"
        >
          <h2
            id="print-guide-heading"
            className="text-sm font-bold uppercase tracking-wider text-ink"
          >
            Printing best practices for fast camera scans
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-3 md:gap-4">
            <div className="rounded-xl border border-border bg-canvas p-4">
              <span className="font-mono text-xs font-bold text-accent">
                SIZE
              </span>
              <p className="mt-1 font-semibold text-ink">
                Minimum 2.5 × 2.5 cm
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Keep every printed QR code at least{" "}
                <strong>2.5 × 2.5 cm</strong>. For table tents and standees,{" "}
                <strong>5 × 5 cm or larger</strong> scans much faster across
                table distance.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-canvas p-4">
              <span className="font-mono text-xs font-bold text-accent">
                MARGIN
              </span>
              <p className="mt-1 font-semibold text-ink">
                White quiet zone built in
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Every SVG and PNG export automatically reserves a crisp{" "}
                <strong>4-module white quiet zone</strong> on all four sides. Do
                not crop tightly or place dark borders directly against the
                dots.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-canvas p-4">
              <span className="font-mono text-xs font-bold text-accent">
                FINISH
              </span>
              <p className="mt-1 font-semibold text-ink">
                Use matte, not glossy
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Choose <strong>matte lamination</strong> or uncoated cardstock
                instead of glossy lamination so overhead tube-lights and phone
                flash glare do not break camera scanning.
              </p>
            </div>
          </div>
        </section>

        {/* Google Drive Workflow Guide */}
        <section
          aria-labelledby="drive-guide-heading"
          className="mt-6 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 sm:p-6"
        >
          <h2
            id="drive-guide-heading"
            className="text-sm font-bold uppercase tracking-wider text-accent-hover"
          >
            Keeping your QR code permanent
          </h2>
          <ol className="mt-3 grid grid-cols-1 gap-3 text-sm text-ink md:grid-cols-3 md:gap-4">
            <li className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <span className="font-mono text-xs font-bold text-accent">
                01
              </span>
              <p className="mt-1 font-semibold text-ink">
                Share as Anyone with the link
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                In Google Drive, open <strong>Share → General access</strong>{" "}
                and choose <strong>Anyone with the link (Viewer)</strong>.
              </p>
            </li>
            <li className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <span className="font-mono text-xs font-bold text-accent">
                02
              </span>
              <p className="mt-1 font-semibold text-ink">
                Update via Manage versions
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Right-click your PDF in Drive →{" "}
                <strong>
                  File information → Manage versions → Upload new version
                </strong>
                . Do not delete and re-upload.
              </p>
            </li>
            <li className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <span className="font-mono text-xs font-bold text-accent">
                03
              </span>
              <p className="mt-1 font-semibold text-ink">
                Zero reprints needed
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                The Drive File ID stays permanent. Guests automatically see the
                latest PDF after Drive finishes processing (usually under 1–2
                minutes).
              </p>
            </li>
          </ol>
        </section>
      </main>

      {/* Mobile Sticky Quick-Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-2.5 shadow-[0_-4px_20px_rgba(28,25,23,0.08)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <button
            type="button"
            onClick={openMobilePreview}
            className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-stone-800 hover:shadow-md"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Preview QR
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isExportingPng}
            aria-label="Download QR as PNG"
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent/50 hover:bg-surface-muted hover:shadow-sm disabled:opacity-60"
          >
            <ImageDown className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            PNG
          </button>
        </div>
      </div>

      {/* Native Accessible Modal Dialog for Mobile Live QR Preview */}
      <dialog
        ref={mobileDialogRef}
        aria-label="Live QR Preview"
        onClose={() => setMobilePreviewOpen(false)}
        onClick={(e) => {
          if (e.target === mobileDialogRef.current) closeMobilePreview();
        }}
        className="mobile-preview-dialog m-auto max-h-[92dvh] w-[min(94vw,420px)] overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-end">
          <button
            type="button"
            onClick={closeMobilePreview}
            aria-label="Close QR preview"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-ink hover:border-accent/50 hover:bg-surface-muted hover:shadow-xs"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {mobilePreviewOpen && <PreviewPanel {...sharedPreviewProps} />}
      </dialog>
    </div>
  );
}
