// Client-safe types, manifest helpers, and validators for Admin Templates.
// Must NEVER import Prisma or Next.js server-only modules.

import {
  getAllTemplateManifests,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import { isOS2Manifest } from "@/src/templates/template.types";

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
  thumbnail: string | null;
  isActive: boolean;
  isPro: boolean;
  isNew: boolean;
  categoryId: string | null;
  categoryName: string | null;
  storesCount: number;
  isRegisteredInCode: boolean;
  engineVersion: 1 | 2;
  manifestName: string;
  manifestDescription: string;
  manifestVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface UnlinkedCodeManifestDTO {
  slug: string;
  name: string;
  description: string;
  version: number;
  engineVersion: 1 | 2;
  previewImage: string | null;
  accessTier: "free" | "pro" | "custom";
  sectionsCount: number;
}

export interface AdminTemplatesSummary {
  total: number;
  active: number;
  inactive: number;
  pro: number;
  categoriesCount: number;
  storesUsingTemplates: number;
  unlinkedCount: number;
  orphanedCount: number;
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
  unlinkedManifests: UnlinkedCodeManifestDTO[];
  summary: AdminTemplatesSummary;
  pagination: AdminTemplatesPagination;
}

export function getRegisteredCodeManifests() {
  return getAllTemplateManifests()
    .filter((manifest) => isRegisteredTemplate(manifest.id))
    .map((manifest) => ({
      slug: manifest.id,
      name: manifest.name,
      description: manifest.description,
      version: manifest.version,
      engineVersion: (isOS2Manifest(manifest) ? 2 : 1) as 1 | 2,
      previewImage: manifest.previewImage ?? null,
      accessTier: (manifest.accessTier ?? "free") as "free" | "pro" | "custom",
      sectionsCount: manifest.homeSections.length,
      defaultSections: manifest.defaultSections.home ?? [],
    }));
}

export function getManifestMetaForSlug(slug: string) {
  const registered = isRegisteredTemplate(slug);
  if (!registered) {
    return {
      isRegisteredInCode: false,
      engineVersion: 1 as const,
      manifestName: slug,
      manifestDescription: "Template bundle missing from code registry.",
      manifestVersion: 0,
    };
  }
  const manifest = getTemplateManifest(slug);
  return {
    isRegisteredInCode: true,
    engineVersion: (isOS2Manifest(manifest) ? 2 : 1) as 1 | 2,
    manifestName: manifest.name,
    manifestDescription: manifest.description,
    manifestVersion: manifest.version,
  };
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

export function formatAdminTemplateDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}
