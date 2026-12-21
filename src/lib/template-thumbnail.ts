// Shared default thumbnail helper for storefront templates.
// Pure TypeScript with zero React/Next/Prisma runtime dependencies.

import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";

export const DEFAULT_TEMPLATE_THUMBNAIL = RIFF_BRAND_ASSETS.logoOrangeSvg;

export function resolveTemplateThumbnail(
  thumbnail: string | null | undefined,
): string {
  const trimmed = thumbnail?.trim();
  return trimmed ? trimmed : DEFAULT_TEMPLATE_THUMBNAIL;
}

export function isDefaultTemplateThumbnail(
  thumbnail: string | null | undefined,
): boolean {
  const trimmed = thumbnail?.trim();
  return !trimmed || trimmed === DEFAULT_TEMPLATE_THUMBNAIL;
}
