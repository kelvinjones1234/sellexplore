import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
} from "@/src/templates/manifests";
import {
  normalizeBrandDefaults,
  normalizeDefaultSections,
} from "@/src/lib/templates/resolve-template";
import type {
  AdminTemplateCategoryDTO,
  AdminTemplateDTO,
  AdminTemplatesResponse,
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
      { description: { contains: q, mode: "insensitive" } },
      { category: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  if (status === "active") {
    where.isActive = true;
  } else if (status === "inactive") {
    where.isActive = false;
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
    storeConfigs,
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
    prisma.storeConfiguration.findMany({
      select: {
        templateId: true,
        draftTemplateId: true,
      },
    }),
  ]);

  // Count distinct stores referencing each template slug (live or draft).
  const storesPerSlug = new Map<string, number>();
  let storesUsingTemplates = 0;

  for (const cfg of storeConfigs) {
    const live = cfg.templateId?.trim();
    const draft = cfg.draftTemplateId?.trim();
    const uniqueSlugs = new Set<string>();
    if (live) uniqueSlugs.add(live);
    if (draft) uniqueSlugs.add(draft);
    if (uniqueSlugs.size > 0) storesUsingTemplates += 1;
    for (const slug of uniqueSlugs) {
      storesPerSlug.set(slug, (storesPerSlug.get(slug) ?? 0) + 1);
    }
  }

  const items: AdminTemplateDTO[] = rows.map((row) => {
    const baseSlug = row.baseTemplateSlug || DEFAULT_TEMPLATE_ID;
    const baseManifest = getTemplateManifest(baseSlug);
    const allowedHomeIds = baseManifest.homeSections.map((sec) => sec.id);

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description ?? null,
      baseTemplateSlug: baseSlug,
      baseTemplateName: baseManifest.name,
      thumbnail: row.thumbnail ?? null,
      isActive: row.isActive,
      isPro: row.isPro,
      isNew: row.isNew,
      categoryId: row.category?.id ?? row.categoryId ?? null,
      categoryName: row.category?.name ?? null,
      brandDefaults: normalizeBrandDefaults(
        row.brandDefaults,
        baseManifest.brandDefaults,
      ),
      defaultSections: normalizeDefaultSections(
        row.defaultSections,
        baseManifest.defaultSections,
        allowedHomeIds,
      ),
      storesCount: storesPerSlug.get(row.slug) ?? 0,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

  return {
    items,
    categories,
    summary: {
      total: totalAll,
      active: activeCount,
      inactive: inactiveCount,
      pro: proCount,
      storesUsingTemplates,
      categoriesCount: categories.length,
    },
    pagination: {
      page,
      pageSize,
      total: totalFiltered,
      totalPages,
    },
  };
}
