"use client";

import { useMemo } from "react";
import type { QrDesignConfig } from "@/lib/qr-design";
import { renderStyledQrSvg } from "@/lib/qr-renderer";

export interface QrCardProps {
  value: string;
  restaurantName: string;
  subtitle: string;
  showLabel: boolean;
  design: QrDesignConfig;
}

/**
 * Live print-ready preview card rendering the exact SVG produced by renderStyledQrSvg
 * so preview, SVG download, and high-DPI PNG export are 100% identical.
 */
export function QrCard({
  value,
  restaurantName,
  subtitle,
  showLabel,
  design,
}: QrCardProps) {
  const rendered = useMemo(
    () =>
      renderStyledQrSvg(value, design, {
        idPrefix: "prev",
        includeHeaderLabel: restaurantName.trim() || "Your Restaurant",
        subtitle,
        showHeaderLabel: showLabel,
      }),
    [value, design, restaurantName, subtitle, showLabel]
  );

  return (
    <div
      className={`mx-auto flex w-full max-w-[360px] items-center justify-center rounded-2xl p-2 transition-all ${
        design.transparentBackground
          ? "border border-dashed border-stone-300 bg-[linear-gradient(45deg,#e7e5e4_25%,transparent_25%),linear-gradient(-45deg,#e7e5e4_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e7e5e4_75%),linear-gradient(-45deg,transparent_75%,#e7e5e4_75%)] [background-position:0_0,0_8px,8px_-8px,-8px_0px] [background-size:16px_16px]"
          : ""
      }`}
    >
      <div
        className="w-full max-w-[330px] drop-shadow-[0_10px_28px_rgba(28,25,23,0.10)] [&>svg]:h-auto [&>svg]:w-full"
        // Safe: all dynamic text, hex colors, and base64 image URLs are strictly validated & XML-escaped inside renderStyledQrSvg.
        dangerouslySetInnerHTML={{ __html: rendered.svgMarkup }}
      />
    </div>
  );
}
