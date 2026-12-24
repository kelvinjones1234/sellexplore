import type React from "react";
import type { OS2ColorScheme } from "@/src/templates/os2.types";

/**
 * Existing project images in `public/` reused across `msales1` defaults and
 * empty-state preview fallbacks. Zero external stock URLs or new assets.
 */
export const MSALES1_LOCAL_IMAGES = [
  "/image1.jpg",
  "/image3.jpg",
  "/image4.jpg",
  "/image6.jpg",
  "/images/lpimg1.webp",
  "/images/lpimg2.webp",
  "/images/lpimg3.webp",
  "/images/lpimg4.webp",
] as const;

export function pickMSales1FallbackImage(index: number): string {
  const safeIdx = Math.abs(Math.floor(index)) % MSALES1_LOCAL_IMAGES.length;
  return MSALES1_LOCAL_IMAGES[safeIdx];
}

export const HERO_STUDIO_STAGE_STYLE: React.CSSProperties = {
  backgroundColor: "#000000",
  backgroundImage:
    "radial-gradient(circle at 50% 62%, rgba(92, 98, 114, 0.34) 0%, rgba(28, 30, 36, 0.18) 38%, rgba(0, 0, 0, 1) 74%)",
};

export const TILE_STUDIO_SILVER_STYLE: React.CSSProperties = {
  backgroundColor: "#E8EAED",
  backgroundImage:
    "radial-gradient(circle at 50% 58%, #F8F9FA 0%, #E8EAED 58%, #DFE2E6 100%)",
};

export const TILE_STUDIO_SNOW_STYLE: React.CSSProperties = {
  backgroundColor: "#DCE3EA",
  backgroundImage:
    "radial-gradient(circle at 70% 28%, #F7F9FC 0%, #DCE3EA 52%, #C7D1DC 100%)",
};

export const TILE_STUDIO_DARK_STYLE: React.CSSProperties = {
  backgroundColor: "#161A21",
  backgroundImage:
    "radial-gradient(circle at 50% 48%, #28303D 0%, #161A21 65%, #0E1116 100%)",
};

export interface ResolvedMSales1Scheme {
  background: string;
  surface: string;
  text: string;
  accent: string;
  isDark: boolean;
}

export function resolveMSales1Scheme(
  schemeId: unknown,
  colorSchemes?: Record<string, OS2ColorScheme>,
): ResolvedMSales1Scheme | undefined {
  if (typeof schemeId !== "string" || !schemeId) return undefined;
  const raw = colorSchemes?.[schemeId];
  if (!raw) return undefined;
  const hex = raw.background.replace("#", "");
  const r = Number.parseInt(hex.slice(0, 2), 16) || 0;
  const g = Number.parseInt(hex.slice(2, 4), 16) || 0;
  const b = Number.parseInt(hex.slice(4, 6), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return {
    background: raw.background,
    surface: raw.surface,
    text: raw.text,
    accent: raw.accent,
    isDark: luminance < 0.45,
  };
}

export function readMSales1PaddingY(
  value: unknown,
  fallback = "py-12 @md:py-16",
): string {
  if (value === "compact") return "py-8 @md:py-10";
  if (value === "spacious") return "py-16 @md:py-24";
  return fallback;
}

export function readMSales1StudioTileStyle(index: number): {
  style: React.CSSProperties;
  isDark: boolean;
} {
  const mod = index % 4;
  if (mod === 1) return { style: TILE_STUDIO_SNOW_STYLE, isDark: false };
  if (mod === 3) return { style: TILE_STUDIO_DARK_STYLE, isDark: true };
  return { style: TILE_STUDIO_SILVER_STYLE, isDark: false };
}

export function msales1CardRadius(fallback = "4px"): string {
  return `var(--brand-radius, ${fallback})`;
}
