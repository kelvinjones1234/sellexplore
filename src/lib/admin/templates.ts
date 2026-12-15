import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  getAllTemplateManifests,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import { isOS2Manifest } from "@/src/templates/template.types";
import {
  getManifestMetaForSlug,
  type AdminTemplateCategoryDTO,
  type AdminTemplateDTO,
  type AdminTemplatesResponse,
  type UnlinkedCodeManifestDTO,
} from "./templates-shared";

export interface QueryAdminTemplatesParams {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: string;
  tier?: string;
  categoryId?: string;
}

export async function listAdminTemplateCategories(): Promise<
  AdminTemplateCategoryDTO[]
> {
  const rows = await prisma.templateCategory.findMany({
    orderBy: [{ name: "asc" }],
    include: {
      _count: {
        select: { templates: true },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? null,
    templatesCount: row._count.templates,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function queryAdminTemplates(
  params: QueryAdminTemplatesParams = {},
): Promise<AdminTemplatesResponse> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(5, Math.floor(params.pageSize ?? 20)));
  const q = params.q?.trim() ?? "";
  const status = params.status?.trim().toLowerCase() ?? "all";
  const tier = params.tier?.trim().toLowerCase() ?? "all";
  const categoryId = params.categoryId?.trim() ?? "all";

  const where: Prisma.TemplateWhereInput = {};

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { category: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  const registeredCodeSlugs = getAllTemplateManifests()
    .filter((manifest) => isRegisteredTemplate(manifest.id))
    .map((manifest) => manifest.id);

  if (status === "active") {
    where.isActive = true;
  } else if (status === "inactive") {
    where.isActive = false;
  } else if (status === "orphaned") {
    where.slug = { notIn: registeredCodeSlugs };
  }

  if (tier === "pro") {
    where.isPro = true;
  } else if (tier === "free") {
    where.isPro = false;
  }

  if (categoryId === "uncategorized") {
    where.categoryId = null;
  } else if (categoryId && categoryId !== "all") {
    where.categoryId = categoryId;
  }

  const [
    totalFiltered,
    rows,
    categories,
    totalAll,
    activeCount,
    inactiveCount,
    proCount,
    allDbSlugs,
    storeConfigs,
    storeThemes,
  ] = await Promise.all([
    prisma.template.count({ where }),
    prisma.template.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    }),
    listAdminTemplateCategories(),
    prisma.template.count(),
    prisma.template.count({ where: { isActive: true } }),
    prisma.template.count({ where: { isActive: false } }),
    prisma.template.count({ where: { isPro: true } }),
    prisma.template.findMany({
      select: { slug: true },
    }),
    prisma.storeConfiguration.findMany({
      select: {
        storeId: true,
        templateId: true,
        draftTemplateId: true,
      },
    }),
    prisma.storeTheme.findMany({
      where: { status: { in: ["PUBLISHED", "DRAFT"] } },
      select: {
        storeId: true,
        templateSlug: true,
      },
    }),
  ]);

  const dbSlugSet = new Set(allDbSlugs.map((t) => t.slug));
  const orphanedCount = allDbSlugs.filter(
    (t) => !isRegisteredTemplate(t.slug),
  ).length;
  const unlinkedManifests: UnlinkedCodeManifestDTO[] = getAllTemplateManifests()
    .filter(
      (manifest) =>
        isRegisteredTemplate(manifest.id) && !dbSlugSet.has(manifest.id),
    )
    .map((manifest) => ({
      slug: manifest.id,
      name: manifest.name,
      description: manifest.description,
      version: manifest.version,
      engineVersion: isOS2Manifest(manifest) ? 2 : 1,
      previewImage: manifest.previewImage ?? null,
      accessTier: (manifest.accessTier ?? "free") as "free" | "pro" | "custom",
      sectionsCount: manifest.homeSections.length,
    }));

  const storeIdsPerSlug = new Map<string, Set<string>>();
  const activeStoreIds = new Set<string>();

  const recordUsage = (slug: string | null | undefined, storeId: string) => {
    const clean = slug?.trim();
    if (!clean) return;
    activeStoreIds.add(storeId);
    let set = storeIdsPerSlug.get(clean);
    if (!set) {
      set = new Set<string>();
      storeIdsPerSlug.set(clean, set);
    }
    set.add(storeId);
  };

  for (const cfg of storeConfigs) {
    recordUsage(cfg.templateId, cfg.storeId);
    recordUsage(cfg.draftTemplateId, cfg.storeId);
  }
  for (const theme of storeThemes) {
    recordUsage(theme.templateSlug, theme.storeId);
  }

  const storesUsingTemplates = activeStoreIds.size;

  const items: AdminTemplateDTO[] = rows.map((row) => {
    const meta = getManifestMetaForSlug(row.slug);
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      thumbnail: row.thumbnail ?? null,
      isActive: row.isActive,
      isPro: row.isPro,
      isNew: row.isNew,
      categoryId: row.category?.id ?? row.categoryId ?? null,
      categoryName: row.category?.name ?? null,
      storesCount: storeIdsPerSlug.get(row.slug)?.size ?? 0,
      ...meta,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

  return {
    items,
    categories,
    unlinkedManifests,
    summary: {
      total: totalAll,
      active: activeCount,
      inactive: inactiveCount,
      pro: proCount,
      categoriesCount: categories.length,
      storesUsingTemplates,
      unlinkedCount: unlinkedManifests.length,
      orphanedCount,
    },
    pagination: {
      page,
      pageSize,
      total: totalFiltered,
      totalPages,
    },
  };
}
