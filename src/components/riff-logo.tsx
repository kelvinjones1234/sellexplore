import Image from "next/image";
import {
  RIFF_BRAND_ASSETS,
  RIFF_LOGO_HEIGHT,
  RIFF_LOGO_WIDTH,
} from "@/src/lib/brand/logo";

export type RiffLogoVariant = "orange" | "white";
export type RiffLogoSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface RiffLogoProps {
  variant?: RiffLogoVariant;
  size?: RiffLogoSize;
  alt?: string;
  className?: string;
  priority?: boolean;
  decorative?: boolean;
}

const SIZE_CLASSES: Record<RiffLogoSize, string> = {
  xs: "h-5 w-auto",
  sm: "h-7 w-auto",
  md: "h-8 w-auto",
  lg: "h-10 w-auto",
  xl: "h-12 w-auto",
};

/**
 * Official Riff vector brand mark preserving the exact 405:310 aspect ratio
 * so the cart handle, wordmark, dot, and both wheels always render unclipped.
 */
export function RiffLogo({
  variant = "orange",
  size = "md",
  alt = "Riff",
  className,
  priority = false,
  decorative = false,
}: RiffLogoProps) {
  const src =
    variant === "white"
      ? RIFF_BRAND_ASSETS.logoWhiteSvg
      : RIFF_BRAND_ASSETS.logoOrangeSvg;

  const hasDimensionOverride = className
    ? /\b(?:!?h-|!?w-|!?size-)/.test(className)
    : false;
  const mergedClassName = [
    "aspect-[405/310] object-contain select-none shrink-0",
    hasDimensionOverride ? "" : SIZE_CLASSES[size],
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Image
      src={src}
      alt={decorative ? "" : alt}
      aria-hidden={decorative || undefined}
      width={RIFF_LOGO_WIDTH}
      height={RIFF_LOGO_HEIGHT}
      unoptimized
      priority={priority}
      className={mergedClassName}
    />
  );
}

export default RiffLogo;
