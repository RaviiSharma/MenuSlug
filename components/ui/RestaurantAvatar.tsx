"use client";

import { useEffect, useState } from "react";
import {
  Cake,
  ChefHat,
  Coffee,
  Flame,
  Leaf,
  Pizza,
  Soup,
  Store,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import {
  DEFAULT_HEADER_ICON,
  type MenuHeaderIconId,
} from "@/lib/header-logo";

export function HeaderIconGlyph({
  icon,
  className = "h-4.5 w-4.5",
}: {
  icon: MenuHeaderIconId;
  className?: string;
}) {
  switch (icon) {
    case "coffee":
      return <Coffee className={className} aria-hidden="true" />;
    case "pizza":
      return <Pizza className={className} aria-hidden="true" />;
    case "flame":
      return <Flame className={className} aria-hidden="true" />;
    case "cake":
      return <Cake className={className} aria-hidden="true" />;
    case "wine":
      return <Wine className={className} aria-hidden="true" />;
    case "leaf":
      return <Leaf className={className} aria-hidden="true" />;
    case "store":
      return <Store className={className} aria-hidden="true" />;
    case "chef-hat":
      return <ChefHat className={className} aria-hidden="true" />;
    case "soup":
      return <Soup className={className} aria-hidden="true" />;
    case "utensils":
    default:
      return <UtensilsCrossed className={className} aria-hidden="true" />;
  }
}

interface RestaurantAvatarProps {
  name: string;
  icon?: MenuHeaderIconId;
  logo?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<RestaurantAvatarProps["size"]>,
  { box: string; glyph: string }
> = {
  sm: { box: "h-8 w-8 rounded-lg", glyph: "h-4 w-4" },
  md: { box: "h-9 w-9 rounded-xl", glyph: "h-4.5 w-4.5" },
  lg: { box: "h-11 w-11 rounded-xl", glyph: "h-5 w-5" },
};

/**
 * Displays a restaurant's custom logo image (uploaded data URI or HTTPS URL)
 * with graceful fallback to the chosen preset icon (or default utensils badge)
 * whenever omitted or if the image URL fails to load.
 */
export function RestaurantAvatar({
  name,
  icon = DEFAULT_HEADER_ICON,
  logo = null,
  size = "md",
  className = "",
}: RestaurantAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [logo]);

  const sizeSpec = SIZE_CLASSES[size];
  const showImage = Boolean(logo) && !imageFailed;

  if (showImage && logo) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-border bg-surface shadow-xs ${sizeSpec.box} ${className}`}
      >
        <img
          src={logo}
          alt={`${name.trim() || "Restaurant"} logo`}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center bg-amber-100 text-accent ${sizeSpec.box} ${className}`}
      aria-hidden="true"
    >
      <HeaderIconGlyph icon={icon} className={sizeSpec.glyph} />
    </div>
  );
}
