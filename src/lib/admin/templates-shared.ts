// Client-safe types, preset options, and validators for Admin Templates.
// Must NEVER import Prisma or Next.js server-only modules.

import {
  DEFAULT_TEMPLATE_ID,
  getAllTemplateManifests,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import type { GlobalBrandDefaults } from "@/src/templates/template.types";
import {
  normalizeBrandDefaults,
  normalizeDefaultSections,
} from "@/src/lib/templates/resolve-template";

export interface AdminTemplateCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  templatesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTemplateDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  baseTemplateSlug: string;
  baseTemplateName: string;
  thumbnail: string | null;
  isActive: boolean;
  isPro: boolean;
  isNew: boolean;
  categoryId: string | null;
  categoryName: string | null;
  brandDefaults: GlobalBrandDefaults;
  defaultSections: Record<string, string[]>;
  storesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTemplatesSummary {
  total: number;
  active: number;
  inactive: number;
  pro: number;
  storesUsingTemplates: number;
  categoriesCount: number;
}

export interface AdminTemplatesPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AdminTemplatesResponse {
  items: AdminTemplateDTO[];
  categories: AdminTemplateCategoryDTO[];
  summary: AdminTemplatesSummary;
  pagination: AdminTemplatesPagination;
}

export const ADMIN_TEMPLATE_FONT_OPTIONS = [
  { label: "Inter (Clean Sans)", value: "Inter, sans-serif" },
  {
    label: "Plus Jakarta Sans",
    value: "'Plus Jakarta Sans', Inter, sans-serif",
  },
  { label: "Playfair Display (Serif)", value: "'Playfair Display', serif" },
  { label: "DM Sans (Geometric)", value: "'DM Sans', Inter, sans-serif" },
  { label: "Space Grotesk", value: "'Space Grotesk', sans-serif" },
  { label: "Merriweather (Editorial)", value: "'Merriweather', serif" },
  { label: "System UI", value: "system-ui, -apple-system, sans-serif" },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, monospace" },
] as const;

export const ADMIN_TEMPLATE_PRIMARY_SWATCHES = [
  "#BC5633",
  "#F97316",
  "#0F0E0D",
  "#3B82F6",
  "#16794F",
  "#8B5CF6",
  "#EC4899",
] as const;

export const ADMIN_TEMPLATE_BG_SWATCHES = [
  "#FFFFFF",
  "#F8FAFC",
  "#F2F4F5",
  "#FAF8F5",
  "#1E293B",
  "#0F0E0D",
] as const;

export const ADMIN_TEMPLATE_TEXT_SWATCHES = [
  "#0F0E0D",
  "#1F2937",
  "#332F2D",
  "#4B5563",
  "#F8FAFC",
  "#E2E8F0",
] as const;

export const ADMIN_TEMPLATE_RADIUS_OPTIONS: ReadonlyArray<{
  value: "sharp" | "soft" | "pill";
  label: string;
  preview: string;
}> = [
  { value: "sharp", label: "Sharp", preview: "4px" },
  { value: "soft", label: "Soft", preview: "12px" },
  { value: "pill", label: "Rounded", preview: "24px" },
];

export const ADMIN_TEMPLATE_NAVBAR_HEIGHT_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: "56px", label: "Compact (56px)" },
  { value: "64px", label: "Standard (64px)" },
  { value: "72px", label: "Tall (72px)" },
  { value: "80px", label: "Spacious (80px)" },
];

export function getRegisteredEngineOptions() {
  return getAllTemplateManifests().map((manifest) => ({
    slug: manifest.id,
    name: manifest.name,
    description: manifest.description,
    homeSections: manifest.homeSections,
    brandDefaults: manifest.brandDefaults,
    defaultSections: manifest.defaultSections,
  }));
}

export function normalizeTemplateSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function isValidTemplateSlug(slug: string): boolean {
  return (
    slug.length >= 2 &&
    slug.length <= 64 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  );
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

export function isValidTemplateThumbnailUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseTemplateBrandDefaultsPayload(
  raw: unknown,
  baseTemplateSlug: string,
): { ok: true; value: GlobalBrandDefaults } | { ok: false; error: string } {
  const baseSlug = isRegisteredTemplate(baseTemplateSlug)
    ? baseTemplateSlug
    : DEFAULT_TEMPLATE_ID;
  const fallback = getTemplateManifest(baseSlug).brandDefaults;

  if (raw === undefined || raw === null) {
    return { ok: true, value: { ...fallback } };
  }

  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Theme palette preset must be a JSON object." };
  }

  const record = raw as Record<string, unknown>;
  for (const field of [
    "primaryColor",
    "secondaryColor",
    "backgroundColor",
    "textColor",
  ] as const) {
    if (record[field] !== undefined) {
      if (
        typeof record[field] !== "string" ||
        !isValidHexColor(record[field] as string)
      ) {
        return {
          ok: false,
          error: `${field} must be a valid 6-digit hex color (e.g. #BC5633).`,
        };
      }
    }
  }

  if (
    record.borderRadius !== undefined &&
    record.borderRadius !== "sharp" &&
    record.borderRadius !== "soft" &&
    record.borderRadius !== "pill"
  ) {
    return {
      ok: false,
      error: "borderRadius must be one of sharp, soft, or pill.",
    };
  }

  return {
    ok: true,
    value: normalizeBrandDefaults(record, fallback),
  };
}

export function parseTemplateDefaultSectionsPayload(
  raw: unknown,
  baseTemplateSlug: string,
):
  | { ok: true; value: Record<string, string[]> }
  | { ok: false; error: string } {
  const baseSlug = isRegisteredTemplate(baseTemplateSlug)
    ? baseTemplateSlug
    : DEFAULT_TEMPLATE_ID;
  const manifest = getTemplateManifest(baseSlug);
  const allowedIds = manifest.homeSections.map((sec) => sec.id);

  if (raw === undefined || raw === null) {
    return { ok: true, value: { ...manifest.defaultSections } };
  }

  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Default sections must be a JSON object." };
  }

  const record = raw as Record<string, unknown>;
  if (record.home !== undefined && !Array.isArray(record.home)) {
    return { ok: false, error: "Home sections must be an array of section IDs." };
  }

  const normalized = normalizeDefaultSections(
    record,
    manifest.defaultSections,
    allowedIds,
  );

  if (!normalized.home || normalized.home.length === 0) {
    return { ok: false, error: "Select at least one homepage section." };
  }

  return { ok: true, value: normalized };
}

export function formatAdminTemplateDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}
