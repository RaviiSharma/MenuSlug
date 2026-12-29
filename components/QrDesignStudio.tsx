"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  Check,
  ChevronDown,
  Frame,
  Grid2x2,
  ImagePlus,
  Info,
  ScanEye,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { FieldError } from "@/components/ui/FieldError";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { renderLogoPresetSvg } from "@/lib/qr-assets";
import {
  BUILT_IN_TEMPLATES,
  CORNER_BORDER_OPTIONS,
  CORNER_CENTER_OPTIONS,
  DOT_STYLE_OPTIONS,
  ECC_LEVEL_OPTIONS,
  FRAME_OPTIONS,
  LOGO_PRESET_OPTIONS,
  normalizeQrDesign,
  type ColorStyle,
  type QrDesignConfig,
  type QrEccLevel,
  type QrLogoPresetId,
  type QrTemplate,
} from "@/lib/qr-design";
import {
  renderCornerBorderSampleSvg,
  renderCornerCenterSampleSvg,
  renderDotSampleSvg,
  renderFrameSampleSvg,
  renderStyledQrSvg,
} from "@/lib/qr-renderer";

interface QrDesignStudioProps {
  design: QrDesignConfig;
  onChange: (next: QrDesignConfig) => void;
  previewValue: string;
  customTemplates: QrTemplate[];
  onDeleteCustomTemplate: (id: string) => void;
  saveAsTemplate: boolean;
  onSaveAsTemplateChange: (checked: boolean) => void;
  templateName: string;
  onTemplateNameChange: (name: string) => void;
}

type StudioTab = "personalize" | "templates";
type AccordionId = "frame" | "style" | "corners" | "ecc" | "logo";

const HEX_INPUT_REGEX = /^#[0-9a-fA-F]{6}$/;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/jpg"]);

function ColorGradientControl({
  label,
  value,
  onChange,
  disabled = false,
  trailing,
}: {
  label: string;
  value: ColorStyle;
  onChange: (next: ColorStyle) => void;
  disabled?: boolean;
  trailing?: React.ReactNode;
}) {
  const inputId = useId();
  const toggleId = useId();
  const [hexDraft, setHexDraft] = useState(value.color.toUpperCase());

  const handleHexChange = (raw: string) => {
    const cleaned = raw.startsWith("#") ? raw : `#${raw}`;
    setHexDraft(cleaned.toUpperCase().slice(0, 7));
    if (HEX_INPUT_REGEX.test(cleaned)) {
      onChange({ ...value, color: cleaned.toLowerCase() });
    }
  };

  const displayHex =
    hexDraft.toLowerCase() === value.color.toLowerCase()
      ? hexDraft
      : value.color.toUpperCase();

  return (
    <div
      className={`rounded-xl border border-border bg-canvas/70 p-3.5 transition ${
        disabled ? "opacity-55" : ""
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-ink">{label}</span>
        <label
          htmlFor={toggleId}
          className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-muted select-none"
        >
          <input
            id={toggleId}
            type="checkbox"
            disabled={disabled}
            checked={value.gradient.enabled}
            onChange={(e) =>
              onChange({
                ...value,
                gradient: {
                  ...value.gradient,
                  enabled: e.target.checked,
                  startColor: value.gradient.enabled
                    ? value.gradient.startColor
                    : value.color,
                },
              })
            }
            className="h-4 w-4 rounded accent-accent"
          />
          Use gradients?
        </label>
      </div>

      {!value.gradient.enabled ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-h-10 items-center gap-2 rounded-lg border border-border-strong bg-surface px-2.5">
            <label htmlFor={inputId} className="sr-only">
              {label} hex value
            </label>
            <input
              id={inputId}
              type="text"
              disabled={disabled}
              value={displayHex}
              onChange={(e) => handleHexChange(e.target.value)}
              onBlur={() => setHexDraft(value.color.toUpperCase())}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-20 bg-transparent font-mono text-xs font-semibold text-ink focus:outline-none"
            />
            <input
              type="color"
              disabled={disabled}
              value={value.color}
              onChange={(e) => {
                setHexDraft(e.target.value.toUpperCase());
                onChange({ ...value, color: e.target.value.toLowerCase() });
              }}
              aria-label={`Pick ${label}`}
              className="h-6 w-7 cursor-pointer rounded border border-border bg-surface p-0"
            />
          </div>
          {trailing}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-ink-muted">
                Start
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-ink">
                  {value.gradient.startColor.toUpperCase()}
                </span>
                <input
                  type="color"
                  disabled={disabled}
                  value={value.gradient.startColor}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      color: e.target.value.toLowerCase(),
                      gradient: {
                        ...value.gradient,
                        startColor: e.target.value.toLowerCase(),
                      },
                    })
                  }
                  aria-label={`${label} gradient start color`}
                  className="h-6 w-7 cursor-pointer rounded border border-border bg-surface p-0"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-ink-muted">
                End
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-ink">
                  {value.gradient.endColor.toUpperCase()}
                </span>
                <input
                  type="color"
                  disabled={disabled}
                  value={value.gradient.endColor}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      gradient: {
                        ...value.gradient,
                        endColor: e.target.value.toLowerCase(),
                      },
                    })
                  }
                  aria-label={`${label} gradient end color`}
                  className="h-6 w-7 cursor-pointer rounded border border-border bg-surface p-0"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
              {(["linear", "radial"] as const).map((type) => {
                const active = value.gradient.type === type;
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onChange({
                        ...value,
                        gradient: { ...value.gradient, type },
                      })
                    }
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
                      active
                        ? "bg-accent text-white"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>

            {value.gradient.type === "linear" && (
              <div className="flex flex-1 items-center gap-2 sm:max-w-[180px]">
                <span className="whitespace-nowrap font-mono text-[11px] text-ink-muted">
                  {value.gradient.rotation}°
                </span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={15}
                  disabled={disabled}
                  value={value.gradient.rotation}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      gradient: {
                        ...value.gradient,
                        rotation: Number(e.target.value),
                      },
                    })
                  }
                  aria-label={`${label} gradient angle`}
                  className="qr-slider h-1.5 w-full cursor-pointer"
                />
              </div>
            )}

            {trailing}
          </div>
        </div>
      )}
    </div>
  );
}

function AccordionCard({
  id,
  title,
  description,
  icon,
  open,
  onToggle,
  children,
}: {
  id: AccordionId;
  title: string;
  description: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: (id: AccordionId) => void;
  children: React.ReactNode;
}) {
  const panelId = `qr-accordion-${id}`;
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface transition">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onToggle(id)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-canvas/70"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"
            aria-hidden="true"
          >
            {icon}
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-bold text-ink">{title}</span>
            <span className="block truncate text-xs text-ink-muted">
              {description}
            </span>
          </div>
        </div>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-ink-muted transition-transform duration-200 ${
            open ? "rotate-180 border-accent/40 bg-accent-soft text-accent" : ""
          }`}
          aria-hidden="true"
        >
          <ChevronDown className="h-4 w-4" />
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="space-y-4 border-t border-border bg-surface p-4"
        >
          {children}
        </div>
      )}
    </div>
  );
}

function TemplatePreviewCard({
  template,
  previewValue,
  onApply,
  onDelete,
}: {
  template: QrTemplate;
  previewValue: string;
  onApply: (template: QrTemplate) => void;
  onDelete?: (id: string) => void;
}) {
  const svgMarkup = useMemo(
    () =>
      renderStyledQrSvg(previewValue, template.design, {
        idPrefix: `tpl-${template.id}`,
        showHeaderLabel: false,
      }).svgMarkup,
    [previewValue, template.design, template.id]
  );

  return (
    <div className="group relative flex flex-col rounded-xl border border-border bg-surface p-3 transition hover:border-accent/60 hover:shadow-sm">
      <button
        type="button"
        onClick={() => onApply(template)}
        className="flex flex-col items-center text-left focus:outline-none"
      >
        <div
          className="flex aspect-square w-full items-center justify-center rounded-lg bg-canvas p-2 [&>svg]:max-h-full [&>svg]:max-w-full"
          // Safe: SVG generated strictly from local template constants
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
        <span className="mt-2.5 w-full truncate text-xs font-bold text-ink group-hover:text-accent">
          {template.name}
        </span>
        <span className="w-full truncate text-[11px] text-ink-muted">
          {template.description}
        </span>
      </button>

      {!template.isBuiltIn && onDelete && (
        <button
          type="button"
          onClick={() => onDelete(template.id)}
          aria-label={`Delete template ${template.name}`}
          className="absolute right-2 top-2 rounded-lg border border-border bg-white/95 p-1.5 text-stone-500 shadow-xs transition hover:border-red-200 hover:bg-red-50 hover:text-danger"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function QrDesignStudio({
  design,
  onChange,
  previewValue,
  customTemplates,
  onDeleteCustomTemplate,
  saveAsTemplate,
  onSaveAsTemplateChange,
  templateName,
  onTemplateNameChange,
}: QrDesignStudioProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>("personalize");
  const [openSections, setOpenSections] = useState<Record<AccordionId, boolean>>({
    frame: true,
    style: false,
    corners: false,
    ecc: false,
    logo: false,
  });
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTemplateCheckId = useId();
  const templateNameId = useId();
  const frameTextId = useId();
  const frameColorId = useId();
  const transparentId = useId();

  const toggleSection = (id: AccordionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleInvertColors = () => {
    const oldFg = design.dotColor;
    const oldBg = design.bgColor;
    onChange({
      ...design,
      dotColor: {
        ...oldBg,
        gradient: { ...oldBg.gradient },
      },
      bgColor: {
        ...oldFg,
        gradient: { ...oldFg.gradient },
      },
      cornerBorderColor: {
        ...oldBg,
        gradient: { ...oldBg.gradient },
      },
      cornerCenterColor: {
        ...oldBg,
        gradient: { ...oldBg.gradient },
      },
      transparentBackground: false,
    });
  };

  const handleSelectLogoPreset = (preset: QrLogoPresetId) => {
    setLogoError(null);
    const shouldBumpEcc =
      preset !== "none" && (design.eccLevel === "L" || design.eccLevel === "M");
    onChange({
      ...design,
      logoPreset: preset,
      customLogoDataUrl: null,
      eccLevel: shouldBumpEcc ? "Q" : design.eccLevel,
    });
  };

  const processUploadedLogo = (file: File) => {
    setLogoError(null);
    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      setLogoError("Please upload a JPG, JPEG, or PNG image.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setLogoError("Logo file must be 2 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const shouldBumpEcc =
          design.eccLevel === "L" || design.eccLevel === "M";
        onChange({
          ...design,
          customLogoDataUrl: reader.result,
          logoPreset: "none",
          eccLevel: shouldBumpEcc ? "Q" : design.eccLevel,
        });
      }
    };
    reader.onerror = () => {
      setLogoError("Could not read that image file. Please try another.");
    };
    reader.readAsDataURL(file);
  };

  const allTemplates = useMemo(
    () => [...customTemplates, ...BUILT_IN_TEMPLATES],
    [customTemplates]
  );

  // Memoize miniature SVG previews so accordions open instantly with zero jank
  const frameThumbs = useMemo(
    () =>
      FRAME_OPTIONS.map((opt) => ({
        ...opt,
        svg: renderFrameSampleSvg(opt.id),
      })),
    []
  );
  const dotThumbs = useMemo(
    () =>
      DOT_STYLE_OPTIONS.map((opt) => ({
        ...opt,
        svg: renderDotSampleSvg(opt.id),
      })),
    []
  );
  const borderThumbs = useMemo(
    () =>
      CORNER_BORDER_OPTIONS.map((opt) => ({
        ...opt,
        svg: renderCornerBorderSampleSvg(opt.id),
      })),
    []
  );
  const centerThumbs = useMemo(
    () =>
      CORNER_CENTER_OPTIONS.map((opt) => ({
        ...opt,
        svg: renderCornerCenterSampleSvg(opt.id),
      })),
    []
  );

  const hasLogoActive =
    Boolean(design.customLogoDataUrl) || design.logoPreset !== "none";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Design the QR</h2>
          <p className="text-xs text-ink-muted">
            Customize frames, dot shapes, gradients, corner eyes, ECC, and logo
            — rendered 100% locally.
          </p>
        </div>

        {/* Personalized / Templates Tabs */}
        <div
          role="tablist"
          aria-label="QR design mode"
          className="inline-flex rounded-xl border border-border bg-canvas p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "personalize"}
            onClick={() => setActiveTab("personalize")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === "personalize"
                ? "bg-surface text-accent shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Personalized design
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "templates"}
            onClick={() => setActiveTab("templates")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === "templates"
                ? "bg-surface text-accent shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Templates ({allTemplates.length})
          </button>
        </div>
      </div>

      {/* Save template when finished checkbox */}
      <div className="rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor={saveTemplateCheckId}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink select-none"
          >
            <input
              id={saveTemplateCheckId}
              type="checkbox"
              checked={saveAsTemplate}
              onChange={(e) => onSaveAsTemplateChange(e.target.checked)}
              className="h-4 w-4 rounded accent-accent"
            />
            Save template when finished
          </label>
          {saveAsTemplate && (
            <div className="min-w-[180px] flex-1">
              <label htmlFor={templateNameId} className="sr-only">
                Template name
              </label>
              <input
                id={templateNameId}
                type="text"
                maxLength={40}
                value={templateName}
                onChange={(e) => onTemplateNameChange(e.target.value)}
                placeholder="Template name (e.g. Patio Brunch)"
                className="min-h-8 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs text-ink placeholder:text-stone-400"
              />
            </div>
          )}
        </div>
      </div>

      {activeTab === "templates" ? (
        <div role="tabpanel" className="space-y-4">
          {customTemplates.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
                Your saved templates
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {customTemplates.map((tpl) => (
                  <TemplatePreviewCard
                    key={tpl.id}
                    template={tpl}
                    previewValue={previewValue}
                    onApply={(selected) => {
                      onChange(normalizeQrDesign(selected.design));
                      setActiveTab("personalize");
                    }}
                    onDelete={onDeleteCustomTemplate}
                  />
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
              Restaurant presets
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {BUILT_IN_TEMPLATES.map((tpl) => (
                <TemplatePreviewCard
                  key={tpl.id}
                  template={tpl}
                  previewValue={previewValue}
                  onApply={(selected) => {
                    onChange(normalizeQrDesign(selected.design));
                    setActiveTab("personalize");
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div role="tabpanel" className="space-y-3">
          {/* 1. FRAME */}
          <AccordionCard
            id="frame"
            title="Frame"
            description="Define the QR code outline by choosing from preset frames."
            icon={<Frame className="h-4.5 w-4.5" />}
            open={openSections.frame}
            onToggle={toggleSection}
          >
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7">
              {frameThumbs.map((opt) => {
                const active = design.frame === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    title={opt.label}
                    onClick={() => onChange({ ...design, frame: opt.id })}
                    className={`flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-[11px] font-semibold ${
                      active
                        ? "border-accent bg-accent-soft text-accent shadow-xs ring-1 ring-accent/35"
                        : "border-border bg-surface text-ink-muted hover:border-accent/45 hover:bg-canvas hover:shadow-xs"
                    }`}
                  >
                    {opt.id === "none" ? (
                      <span className="flex h-12 items-center justify-center">
                        <Ban className="h-6 w-6" aria-hidden="true" />
                      </span>
                    ) : (
                      <span
                        className="flex h-12 items-center justify-center"
                        dangerouslySetInnerHTML={{ __html: opt.svg }}
                      />
                    )}
                    <span className="w-full truncate text-center">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {design.frame !== "none" && (
              <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={frameTextId}
                    className="text-xs font-semibold text-ink"
                  >
                    Frame label text
                  </label>
                  <input
                    id={frameTextId}
                    type="text"
                    maxLength={28}
                    value={design.frameText}
                    onChange={(e) =>
                      onChange({ ...design, frameText: e.target.value })
                    }
                    placeholder="SCAN MENU"
                    className="min-h-10 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-stone-400"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={frameColorId}
                    className="text-xs font-semibold text-ink"
                  >
                    Frame color
                  </label>
                  <div className="flex min-h-10 items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface px-3 py-1.5">
                    <span className="font-mono text-xs font-semibold text-ink">
                      {design.frameColor.toUpperCase()}
                    </span>
                    <input
                      id={frameColorId}
                      type="color"
                      value={design.frameColor}
                      onChange={(e) =>
                        onChange({
                          ...design,
                          frameColor: e.target.value.toLowerCase(),
                        })
                      }
                      className="h-6 w-8 cursor-pointer rounded border border-border bg-surface p-0"
                    />
                  </div>
                </div>
              </div>
            )}
          </AccordionCard>

          {/* 2. QR CODE STYLE */}
          <AccordionCard
            id="style"
            title="QR code style"
            description="Customize the central pattern by combining shapes, colors, and gradients."
            icon={<Grid2x2 className="h-4.5 w-4.5" />}
            open={openSections.style}
            onToggle={toggleSection}
          >
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7">
              {dotThumbs.map((opt) => {
                const active = design.dotStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    title={opt.label}
                    onClick={() => onChange({ ...design, dotStyle: opt.id })}
                    className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-[11px] font-semibold ${
                      active
                        ? "border-accent bg-accent-soft text-accent shadow-xs ring-1 ring-accent/35"
                        : "border-border bg-surface text-ink-muted hover:border-accent/45 hover:bg-canvas hover:shadow-xs"
                    }`}
                  >
                    <span dangerouslySetInnerHTML={{ __html: opt.svg }} />
                    <span className="w-full truncate text-center">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <StatusBanner tone="info" role="status">
              <span className="text-xs">
                For optimal scanning, use high-contrast colors — a dark dot
                color paired with a crisp white background works best under
                restaurant lighting.
              </span>
            </StatusBanner>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Dots &amp; background
              </p>

              <ColorGradientControl
                label="QR dot colour"
                value={design.dotColor}
                onChange={(dotColor) => onChange({ ...design, dotColor })}
              />

              <ColorGradientControl
                label="Background colour"
                value={design.bgColor}
                disabled={design.transparentBackground}
                onChange={(bgColor) => onChange({ ...design, bgColor })}
                trailing={
                  <label
                    htmlFor={transparentId}
                    className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink select-none"
                  >
                    <input
                      id={transparentId}
                      type="checkbox"
                      checked={design.transparentBackground}
                      onChange={(e) =>
                        onChange({
                          ...design,
                          transparentBackground: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-accent"
                    />
                    Transparent background
                  </label>
                }
              />
            </div>
          </AccordionCard>

          {/* 3. CORNERS */}
          <AccordionCard
            id="corners"
            title="Corners"
            description="Modify the shape and color of the three finder corners for a unique finish."
            icon={<Grid2x2 className="h-4.5 w-4.5" />}
            open={openSections.corners}
            onToggle={toggleSection}
          >
            <div>
              <p className="mb-2 text-xs font-bold text-ink">Border style</p>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-10">
                {borderThumbs.map((opt) => {
                  const active = design.cornerBorderStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      aria-label={`Corner border: ${opt.label}`}
                      title={opt.label}
                      onClick={() =>
                        onChange({ ...design, cornerBorderStyle: opt.id })
                      }
                      className={`flex min-h-11 aspect-square items-center justify-center rounded-xl border p-1.5 transition ${
                        active
                          ? "border-accent bg-accent-soft text-accent ring-1 ring-accent/35"
                          : "border-border bg-surface text-ink-muted hover:border-border-strong hover:bg-canvas"
                      }`}
                    >
                      <span dangerouslySetInnerHTML={{ __html: opt.svg }} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-ink">Center style</p>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-10">
                {centerThumbs.map((opt) => {
                  const active = design.cornerCenterStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      aria-label={`Corner center: ${opt.label}`}
                      title={opt.label}
                      onClick={() =>
                        onChange({ ...design, cornerCenterStyle: opt.id })
                      }
                      className={`flex min-h-11 aspect-square items-center justify-center rounded-xl border p-1.5 transition ${
                        active
                          ? "border-accent bg-accent-soft text-accent ring-1 ring-accent/35"
                          : "border-border bg-surface text-ink-muted hover:border-border-strong hover:bg-canvas"
                      }`}
                    >
                      <span dangerouslySetInnerHTML={{ __html: opt.svg }} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <ColorGradientControl
                label="Corner border colour"
                value={design.cornerBorderColor}
                onChange={(cornerBorderColor) =>
                  onChange({ ...design, cornerBorderColor })
                }
              />

              <ColorGradientControl
                label="Corner center colour"
                value={design.cornerCenterColor}
                onChange={(cornerCenterColor) =>
                  onChange({ ...design, cornerCenterColor })
                }
              />

              <button
                type="button"
                onClick={handleInvertColors}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink shadow-xs hover:border-accent/50 hover:bg-surface-muted hover:shadow-sm"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Invert colours
              </button>
            </div>
          </AccordionCard>

          {/* 4. CORRECTION LEVEL */}
          <AccordionCard
            id="ecc"
            title="Correction Level"
            description="Ensures reliable reading by compensating for damage, glare, or a center logo."
            icon={<ScanEye className="h-4.5 w-4.5" />}
            open={openSections.ecc}
            onToggle={toggleSection}
          >
            <div className="flex items-start gap-2 rounded-xl border border-border bg-canvas px-3 py-2 text-xs text-ink-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                Higher levels recover more occluded modules (ideal when placing
                a logo in the center), though the grid becomes slightly denser.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {ECC_LEVEL_OPTIONS.map((opt) => {
                const active = design.eccLevel === opt.id;
                const miniSvg = renderStyledQrSvg(
                  previewValue,
                  {
                    ...design,
                    frame: "none",
                    logoPreset: "none",
                    customLogoDataUrl: null,
                    transparentBackground: false,
                    bgColor: {
                      ...design.bgColor,
                      color: "#ffffff",
                      gradient: { ...design.bgColor.gradient, enabled: false },
                    },
                    dotColor: {
                      ...design.dotColor,
                      color: active ? "#1c1917" : "#a8a29e",
                      gradient: { ...design.dotColor.gradient, enabled: false },
                    },
                    cornerBorderColor: {
                      ...design.cornerBorderColor,
                      color: active ? "#1c1917" : "#a8a29e",
                      gradient: {
                        ...design.cornerBorderColor.gradient,
                        enabled: false,
                      },
                    },
                    cornerCenterColor: {
                      ...design.cornerCenterColor,
                      color: active ? "#b45309" : "#a8a29e",
                      gradient: {
                        ...design.cornerCenterColor.gradient,
                        enabled: false,
                      },
                    },
                    eccLevel: opt.id as QrEccLevel,
                  },
                  { idPrefix: `ecc-${opt.id}`, showHeaderLabel: false }
                ).svgMarkup;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...design, eccLevel: opt.id })}
                    className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition ${
                      active
                        ? "border-accent bg-accent-soft/70 ring-1 ring-accent/35"
                        : "border-border bg-surface hover:border-border-strong hover:bg-canvas"
                    }`}
                  >
                    <div
                      className="w-20 [&>svg]:h-auto [&>svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: miniSvg }}
                    />
                    <div className="mt-2 flex w-full items-center justify-between gap-1">
                      <span
                        className={`text-xs font-bold ${
                          active ? "text-accent" : "text-ink-muted"
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          active
                            ? "border-accent/40 bg-white text-accent"
                            : "border-border bg-canvas text-ink-muted"
                        }`}
                      >
                        {opt.recovery}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </AccordionCard>

          {/* 5. ADD LOGO */}
          <AccordionCard
            id="logo"
            title="Add logo"
            description="Add a central logo by uploading your image or choosing one of our presets."
            icon={<ImagePlus className="h-4.5 w-4.5" />}
            open={openSections.logo}
            onToggle={toggleSection}
          >
            <div>
              <p className="mb-2 text-xs font-bold text-ink">Select a logo</p>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {LOGO_PRESET_OPTIONS.map((opt) => {
                  const active =
                    !design.customLogoDataUrl && design.logoPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      title={opt.label}
                      onClick={() => handleSelectLogoPreset(opt.id)}
                      className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-[11px] font-semibold ${
                        active
                          ? "border-accent bg-accent-soft text-accent shadow-xs ring-1 ring-accent/35"
                          : "border-border bg-surface text-ink-muted hover:border-accent/45 hover:bg-canvas hover:shadow-xs"
                      }`}
                    >
                      {opt.id === "none" ? (
                        <span className="flex h-10 w-10 items-center justify-center">
                          <Ban className="h-6 w-6" aria-hidden="true" />
                        </span>
                      ) : (
                        <svg
                          viewBox="0 0 100 100"
                          width="38"
                          height="38"
                          aria-hidden="true"
                          dangerouslySetInnerHTML={{
                            __html: renderLogoPresetSvg(opt.id),
                          }}
                        />
                      )}
                      <span className="w-full truncate text-center">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Logo Upload Dropzone */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processUploadedLogo(file);
                  e.target.value = "";
                }}
              />

              {design.customLogoDataUrl ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={design.customLogoDataUrl}
                      alt="Uploaded QR center logo"
                      className="h-12 w-12 rounded-lg border border-emerald-200 bg-white object-cover"
                    />
                    <div className="text-xs">
                      <p className="flex items-center gap-1 font-bold text-emerald-900">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Custom logo active
                      </p>
                      <p className="text-emerald-800/80">
                        Centered cleanly with automatic quiet cutout.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...design, customLogoDataUrl: null })
                      }
                      aria-label="Remove uploaded logo"
                      className="rounded-lg border border-border bg-white p-1.5 text-stone-500 hover:border-red-200 hover:bg-red-50 hover:text-danger"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingLogo(true);
                  }}
                  onDragLeave={() => setIsDraggingLogo(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingLogo(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) processUploadedLogo(file);
                  }}
                  className={`flex min-h-12 w-full flex-wrap items-center justify-center gap-2 rounded-xl border-2 border-dashed px-3.5 py-2.5 text-center text-xs sm:text-sm ${
                    isDraggingLogo
                      ? "border-accent bg-accent-soft text-accent shadow-sm"
                      : "border-border-strong bg-canvas/50 text-ink-muted hover:border-accent/60 hover:bg-canvas hover:text-ink hover:shadow-xs"
                  }`}
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-ink">Add your logo</span>
                  <span className="text-xs">(JPG, JPEG, or PNG / 2MB max)</span>
                </button>
              )}

              {logoError && (
                <div className="mt-2" role="alert">
                  <FieldError id="logo-upload-error" message={logoError} />
                </div>
              )}

              {hasLogoActive &&
                (design.eccLevel === "L" || design.eccLevel === "M") && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-accent-hover">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Tip: Switch Correction Level to Q (25%) or H (30%) for the
                    most reliable scans with a center logo.
                  </p>
                )}
            </div>
          </AccordionCard>
        </div>
      )}
    </div>
  );
}
