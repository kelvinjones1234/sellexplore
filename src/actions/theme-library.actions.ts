"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { requireAuthStore } from "@/src/lib/auth";
import { invalidateStoreDesign } from "@/src/lib/cache/invalidate";
import { assertStoreNotSuspended } from "@/src/lib/store-suspension";
import {
  canStoreInstallOrEditTemplate,
  canStorePublishTemplate,
  doesStoreHaveProTemplateAccess,
} from "@/src/lib/template-access";
import {
  OS2_SCHEMA_VERSION,
} from "@/src/lib/schema-version";
import {
  validateNavigation,
  validateOS2PageTemplate,
  validateOS2SectionGroup,
  validateOS2SettingsData,
} from "@/src/lib/validate-payload";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import {
  adaptLegacyV1FooterGroupToOS2,
  adaptLegacyV1HeaderGroupToOS2,
  adaptLegacyV1PageToOS2,
} from "@/src/lib/os2-legacy-adapter";
import {
  isOS2Manifest,
  type TemplateManifestV2,
} from "@/src/templates/template.types";
import {
  buildFactoryOS2PageTemplate,
  buildFactoryOS2ThemeDefaults,
  DEFAULT_THEME_NAVIGATION,
  STANDARD_OS2_PAGES,
} from "@/src/lib/os2-theme-defaults";

const MAX_DRAFT_THEMES_PER_STORE = 10;
const CUSTOM_PAGE_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_CUSTOM_PAGE_SLUGS = new Set([
  "home",
  "about",
  "categories",
  "category",
  "p",
  "product",
  "products",
  "cart",
  "checkout",
  "pay",
  "invoice",
  "pages",
  "api",
  "admin",
  "dashboard",
]);

const BRAND_KEYS = [
  "primaryColor",
  "secondaryColor",
  "backgroundColor",
  "textColor",
  "headingFont",
  "bodyFont",
  "borderRadius",
  "navbarHeight",
] as const;

function asJson(value: unknown): Prisma.InputJsonValue {
  return (value ?? {}) as Prisma.InputJsonValue;
}

async function resolveStoreSlug(
  storeId: string,
  authSlug?: string | null,
): Promise<string | null> {
  if (authSlug) return authSlug;
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { slug: true },
  });
  return store?.slug ?? null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function resolvePageKeyFromRoute(route: string): string {
  const match = STANDARD_OS2_PAGES.find((p) => p.route === route);
  if (match) return match.pageKey;
  const clean = route.replace(/^\/+/, "").replace(/[^a-z0-9/_-]+/gi, "-");
  return `page:${clean || "home"}`;
}

function extractCarriedBrandTokens(
  sourceSettings: unknown,
  fallbackDefaults: Record<string, unknown>,
): Record<string, unknown> {
  const source = asRecord(sourceSettings);
  const result: Record<string, unknown> = {};
  for (const key of BRAND_KEYS) {
    const val = source[key];
    if (typeof val === "string" && val.trim().length > 0) {
      result[key] = val.trim();
    } else if (fallbackDefaults[key] !== undefined) {
      result[key] = fallbackDefaults[key];
    }
  }
  return result;
}

function resolveOS2ManifestOrDefault(slug: string): TemplateManifestV2 {
  const candidate = getTemplateManifest(slug);
  if (isOS2Manifest(candidate)) return candidate;
  const fallback = getTemplateManifest(DEFAULT_TEMPLATE_ID);
  if (isOS2Manifest(fallback)) return fallback;
  throw new Error(
    `[theme-library] Core default template "${DEFAULT_TEMPLATE_ID}" is missing an OS 2.0 manifest.`,
  );
}

/**
 * Ensures `storeId` has at least one `PUBLISHED` StoreTheme row by bootstrapping
 * from StoreConfiguration (or DEFAULT_TEMPLATE_ID if fresh) when needed.
 */
export async function ensureStoreHasPublishedTheme(storeId: string): Promise<string> {
  const existing = await prisma.storeTheme.findFirst({
    where: { storeId, status: "PUBLISHED" },
    select: { id: true },
  });
  if (existing) return existing.id;

  const config = await prisma.storeConfiguration.findUnique({
    where: { storeId },
    include: { pages: true },
  });

  const slug =
    config?.templateId && isRegisteredTemplate(config.templateId)
      ? config.templateId
      : DEFAULT_TEMPLATE_ID;
  const manifest = resolveOS2ManifestOrDefault(slug);

  const created = await prisma.$transaction(async (tx) => {
    const doubleCheck = await tx.storeTheme.findFirst({
      where: { storeId, status: "PUBLISHED" },
      select: { id: true },
    });
    if (doubleCheck) return doubleCheck.id;

    const homeConfigPage = config?.pages?.find((p) => p.route === "/");
    const headerGroupPayload = adaptLegacyV1HeaderGroupToOS2(
      null,
      homeConfigPage?.layout,
      manifest,
    );
    const footerGroupPayload = adaptLegacyV1FooterGroupToOS2(
      null,
      homeConfigPage?.layout,
      manifest,
    );

    const theme = await tx.storeTheme.create({
      data: {
        storeId,
        templateSlug: manifest.id,
        name: manifest.name,
        status: "PUBLISHED",
        engineVersion: 2,
        schemaVersion: OS2_SCHEMA_VERSION,
        settingsData: asJson(
          Object.keys(asRecord(config?.globalTemplate)).length > 0
            ? config?.globalTemplate
            : manifest.brandDefaults,
        ),
        navigation: asJson(
          Array.isArray(config?.navigation) && config.navigation.length > 0
            ? config.navigation
            : DEFAULT_THEME_NAVIGATION,
        ),
        headerGroup: asJson(headerGroupPayload),
        footerGroup: asJson(footerGroupPayload),
        publishedAt: new Date(),
      },
      select: { id: true },
    });

    const configPages = config?.pages ?? [];
    const standardRows = STANDARD_OS2_PAGES.map((std) => {
      const matched = configPages.find((cp) => cp.route === std.route);
      return {
        storeThemeId: theme.id,
        pageKey: std.pageKey,
        route: std.route,
        title: matched?.name || std.title,
        isCustom: false,
        isPublished: true,
        templateJson: asJson(
          adaptLegacyV1PageToOS2(matched?.layout, std.pageKey, manifest),
        ),
        schemaVersion: OS2_SCHEMA_VERSION,
      };
    });
    const customRows = configPages
      .filter((cp) => cp.route.startsWith("/pages/"))
      .map((cp) => {
        const pageKey = resolvePageKeyFromRoute(cp.route);
        return {
          storeThemeId: theme.id,
          pageKey,
          route: cp.route,
          title: cp.name,
          isCustom: true,
          isPublished: true,
          templateJson: asJson(
            adaptLegacyV1PageToOS2(cp.layout, pageKey, manifest),
          ),
          schemaVersion: OS2_SCHEMA_VERSION,
        };
      });
    await tx.storeThemePage.createMany({
      data: [...standardRows, ...customRows],
    });

    return theme.id;
  });

  return created;
}

export interface StoreThemeSummaryDTO {
  id: string;
  templateSlug: string;
  templateName: string;
  name: string;
  status: "PUBLISHED" | "DRAFT" | "ARCHIVED";
  engineVersion: 1 | 2;
  isPro: boolean;
  thumbnail: string | null;
  publishedAt: string | null;
  updatedAt: string;
  versionsCount: number;
  pagesCount: number;
}

export interface StoreThemeVersionDTO {
  id: string;
  label: string;
  createdAt: string;
}

export async function listStoreThemesAction() {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }

    const storeId = auth.store.id;
    await ensureStoreHasPublishedTheme(storeId);

    const [themes, catalogRows, hasProAccess, storeRecord] = await Promise.all([
      prisma.storeTheme.findMany({
        where: { storeId, status: { in: ["PUBLISHED", "DRAFT"] } },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        select: {
          id: true,
          templateSlug: true,
          name: true,
          status: true,
          engineVersion: true,
          publishedAt: true,
          updatedAt: true,
          _count: { select: { pages: true, versions: true } },
        },
      }),
      prisma.template.findMany({
        select: { slug: true, name: true, thumbnail: true, isPro: true },
      }),
      doesStoreHaveProTemplateAccess(storeId),
      prisma.store.findUnique({
        where: { id: storeId },
        select: { slug: true },
      }),
    ]);

    const catalogBySlug = new Map(catalogRows.map((c) => [c.slug, c]));

    const mapped: StoreThemeSummaryDTO[] = themes.map((t) => {
      const manifest = getTemplateManifest(t.templateSlug);
      const cat = catalogBySlug.get(t.templateSlug);
      return {
        id: t.id,
        templateSlug: t.templateSlug,
        templateName: cat?.name || manifest.name,
        name: t.name,
        status: t.status,
        engineVersion: isOS2Manifest(manifest)
          ? 2
          : t.engineVersion === 2
            ? 2
            : 1,
        isPro: cat?.isPro ?? manifest.accessTier === "pro",
        thumbnail: cat?.thumbnail || manifest.previewImage || null,
        publishedAt: t.publishedAt ? t.publishedAt.toISOString() : null,
        updatedAt: t.updatedAt.toISOString(),
        versionsCount: t._count.versions,
        pagesCount: t._count.pages,
      };
    });

    const publishedTheme =
      mapped.find((t) => t.status === "PUBLISHED") ?? null;
    const draftThemes = mapped.filter((t) => t.status === "DRAFT");

    return {
      success: true as const,
      data: {
        publishedTheme,
        draftThemes,
        hasProAccess,
        publishedThemeRequiresUpgrade: Boolean(
          publishedTheme?.isPro && !hasProAccess,
        ),
        storeSlug: storeRecord?.slug || auth.store.slug || "",
      },
    };
  } catch (error) {
    console.error("[listStoreThemesAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to load Store Theme Library.",
    };
  }
}

export async function listThemeVersionsAction(storeThemeId: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId: auth.store.id },
      select: { id: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const versions = await prisma.storeThemeVersion.findMany({
      where: { storeThemeId: theme.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: { id: true, label: true, createdAt: true },
    });

    return {
      success: true as const,
      versions: versions.map((v) => ({
        id: v.id,
        label: v.label,
        createdAt: v.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error("[listThemeVersionsAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to load theme versions.",
    };
  }
}

export async function installThemeAction(
  templateSlug: string,
  options?: { name?: string },
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }

    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const access = await canStoreInstallOrEditTemplate(storeId, templateSlug);
    if (!access.allowed) {
      return {
        success: false as const,
        code: access.code,
        message: access.reason || "Template is unavailable.",
      };
    }

    const draftCount = await prisma.storeTheme.count({
      where: { storeId, status: "DRAFT" },
    });
    if (draftCount >= MAX_DRAFT_THEMES_PER_STORE) {
      return {
        success: false as const,
        message: `You can keep up to ${MAX_DRAFT_THEMES_PER_STORE} draft themes. Delete an unused draft to add a new theme.`,
      };
    }

    await ensureStoreHasPublishedTheme(storeId);
    const liveTheme = await prisma.storeTheme.findFirst({
      where: { storeId, status: "PUBLISHED" },
      select: { settingsData: true, navigation: true },
    });

    const manifest = resolveOS2ManifestOrDefault(templateSlug);

    // Carry over brand tokens (primary/secondary/bg/text/fonts/radius/navHeight)
    const baseSettings: Record<string, unknown> = {};
    for (const group of manifest.settingsSchema) {
      for (const field of group.settings) {
        if (field.default !== undefined) {
          baseSettings[field.id] = field.default;
        }
      }
    }

    const carriedBrand = extractCarriedBrandTokens(
      liveTheme?.settingsData,
      manifest.brandDefaults as unknown as Record<string, unknown>,
    );
    const initialSettings = { ...baseSettings, ...carriedBrand };
    const initialNav =
      Array.isArray(liveTheme?.navigation) && liveTheme.navigation.length > 0
        ? liveTheme.navigation
        : DEFAULT_THEME_NAVIGATION.map((item) => ({ ...item }));

    const customLabel = options?.name?.trim().slice(0, 80);
    const themeName = customLabel || manifest.name;

    const created = await prisma.$transaction(async (tx) => {
      const theme = await tx.storeTheme.create({
        data: {
          storeId,
          templateSlug,
          name: themeName,
          status: "DRAFT",
          engineVersion: 2,
          schemaVersion: OS2_SCHEMA_VERSION,
          settingsData: asJson(initialSettings),
          navigation: asJson(initialNav),
          headerGroup: asJson(manifest.defaultHeaderGroup),
          footerGroup: asJson(manifest.defaultFooterGroup),
        },
        select: {
          id: true,
          name: true,
          templateSlug: true,
          engineVersion: true,
        },
      });

      await tx.storeThemePage.createMany({
        data: STANDARD_OS2_PAGES.map((p) => ({
          storeThemeId: theme.id,
          pageKey: p.pageKey,
          route: p.route,
          title: p.title,
          isCustom: false,
          isPublished: true,
          templateJson: asJson(manifest.defaultPageTemplates[p.pageKey]),
          schemaVersion: OS2_SCHEMA_VERSION,
        })),
      });

      return theme;
    });

    revalidatePath("/dashboard/store-settings/store-appearance/templates");
    return { success: true as const, data: created };
  } catch (error) {
    console.error("[installThemeAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to install theme to Theme Library.",
    };
  }
}

export async function duplicateThemeAction(storeThemeId: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }

    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const draftCount = await prisma.storeTheme.count({
      where: { storeId, status: "DRAFT" },
    });
    if (draftCount >= MAX_DRAFT_THEMES_PER_STORE) {
      return {
        success: false as const,
        message: `You can keep up to ${MAX_DRAFT_THEMES_PER_STORE} draft themes.`,
      };
    }

    const source = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      include: { pages: true },
    });
    if (!source) {
      return { success: false as const, message: "Theme not found." };
    }

    const dupAccess = await canStoreInstallOrEditTemplate(
      storeId,
      source.templateSlug,
    );
    if (!dupAccess.allowed) {
      return {
        success: false as const,
        code: dupAccess.code,
        message: dupAccess.reason || "Template is unavailable to duplicate.",
      };
    }

    const copyName = `${source.name} (Copy)`.slice(0, 80);

    const duplicated = await prisma.$transaction(async (tx) => {
      const theme = await tx.storeTheme.create({
        data: {
          storeId,
          templateSlug: source.templateSlug,
          name: copyName,
          status: "DRAFT",
          engineVersion: 2,
          schemaVersion: OS2_SCHEMA_VERSION,
          settingsData: asJson(source.settingsData),
          navigation: asJson(source.navigation),
          headerGroup: asJson(source.headerGroup),
          footerGroup: asJson(source.footerGroup),
        },
        select: { id: true, name: true, templateSlug: true },
      });

      if (source.pages.length > 0) {
        await tx.storeThemePage.createMany({
          data: source.pages.map((p) => ({
            storeThemeId: theme.id,
            pageKey: p.pageKey,
            route: p.route,
            title: p.title,
            isCustom: p.isCustom,
            isPublished: p.isPublished,
            templateJson: asJson(p.templateJson),
            schemaVersion: p.schemaVersion,
          })),
        });
      }

      return theme;
    });

    revalidatePath("/dashboard/store-settings/store-appearance/templates");
    return { success: true as const, data: duplicated };
  } catch (error) {
    console.error("[duplicateThemeAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to duplicate theme.",
    };
  }
}

export async function renameThemeAction(storeThemeId: string, name: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    await assertStoreNotSuspended(auth.store.id);

    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 80) {
      return {
        success: false as const,
        message: "Theme name must be between 1 and 80 characters.",
      };
    }

    const updated = await prisma.storeTheme.updateMany({
      where: { id: storeThemeId, storeId: auth.store.id },
      data: { name: trimmed },
    });

    if (updated.count === 0) {
      return { success: false as const, message: "Theme not found." };
    }

    revalidatePath("/dashboard/store-settings/store-appearance/templates");
    return { success: true as const, name: trimmed };
  } catch (error) {
    console.error("[renameThemeAction] Error:", error);
    return { success: false as const, message: "Failed to rename theme." };
  }
}

export async function deleteDraftThemeAction(storeThemeId: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    await assertStoreNotSuspended(auth.store.id);

    const target = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId: auth.store.id },
      select: { id: true, status: true },
    });

    if (!target) {
      return { success: false as const, message: "Theme not found." };
    }
    if (target.status === "PUBLISHED") {
      return {
        success: false as const,
        message: "You cannot delete your active live theme.",
      };
    }

    await prisma.storeTheme.delete({ where: { id: target.id } });
    revalidatePath("/dashboard/store-settings/store-appearance/templates");
    return { success: true as const };
  } catch (error) {
    console.error("[deleteDraftThemeAction] Error:", error);
    return { success: false as const, message: "Failed to delete theme." };
  }
}

export interface SaveStoreThemePayload {
  settingsData: unknown;
  navigation: unknown;
  headerGroup?: unknown;
  footerGroup?: unknown;
  pages: {
    pageKey: string;
    route: string;
    title: string;
    isCustom?: boolean;
    isPublished?: boolean;
    templateJson: unknown;
  }[];
}

export async function saveStoreThemeDraftAction(
  storeThemeId: string,
  payload: SaveStoreThemePayload,
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      select: { id: true, templateSlug: true, status: true, engineVersion: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const access =
      theme.status === "PUBLISHED"
        ? await canStorePublishTemplate(storeId, theme.templateSlug)
        : await canStoreInstallOrEditTemplate(storeId, theme.templateSlug);
    if (!access.allowed) {
      return {
        success: false as const,
        code: access.code,
        requiresUpgrade: Boolean(access.requiresUpgrade),
        upgradeUrl: access.upgradeUrl,
        message:
          access.reason ||
          (theme.status === "PUBLISHED"
            ? "Upgrade required to save changes to this live Pro theme."
            : "Theme is unavailable."),
      };
    }

    const manifest = getTemplateManifest(theme.templateSlug);
    const navValidation = validateNavigation(payload.navigation);
    if (!navValidation.ok) {
      return { success: false as const, message: navValidation.error };
    }

    if (!isOS2Manifest(manifest)) {
      return {
        success: false as const,
        message: "Only OS 2.0 themes are supported.",
      };
    }

    const settingsRes = validateOS2SettingsData(
      payload.settingsData,
      manifest,
    );
    if (!settingsRes.ok) {
      return { success: false as const, message: settingsRes.error };
    }
    const validatedSettings = settingsRes.value!;

    const headerRes = validateOS2SectionGroup(
      payload.headerGroup ?? manifest.defaultHeaderGroup,
      manifest,
      "header",
    );
    if (!headerRes.ok) {
      return { success: false as const, message: headerRes.error };
    }
    const validatedHeader = headerRes.value;

    const footerRes = validateOS2SectionGroup(
      payload.footerGroup ?? manifest.defaultFooterGroup,
      manifest,
      "footer",
    );
    if (!footerRes.ok) {
      return { success: false as const, message: footerRes.error };
    }
    const validatedFooter = footerRes.value;

    const validatedPages: {
      pageKey: string;
      route: string;
      title: string;
      isCustom: boolean;
      isPublished: boolean;
      templateJson: unknown;
    }[] = [];

    for (const page of payload.pages) {
      const pageRes = validateOS2PageTemplate(page.templateJson, manifest);
      if (!pageRes.ok) {
        return {
          success: false as const,
          message: `Invalid sections on "${page.title}": ${pageRes.error}`,
        };
      }
      validatedPages.push({
        pageKey: page.pageKey,
        route: page.route,
        title: page.title.slice(0, 80) || "Page",
        isCustom: Boolean(page.isCustom),
        isPublished: page.isPublished !== false,
        templateJson: pageRes.value,
      });
    }

    const schemaVersion = OS2_SCHEMA_VERSION;

    await prisma.$transaction(async (tx) => {
      await tx.storeTheme.update({
        where: { id: theme.id },
        data: {
          engineVersion: 2,
          schemaVersion,
          settingsData: asJson(validatedSettings),
          navigation: asJson(navValidation.value),
          headerGroup: asJson(validatedHeader),
          footerGroup: asJson(validatedFooter),
        },
      });

      for (const page of validatedPages) {
        await tx.storeThemePage.upsert({
          where: {
            storeThemeId_pageKey: {
              storeThemeId: theme.id,
              pageKey: page.pageKey,
            },
          },
          update: {
            route: page.route,
            title: page.title,
            isCustom: page.isCustom,
            isPublished: page.isPublished,
            templateJson: asJson(page.templateJson),
            schemaVersion,
          },
          create: {
            storeThemeId: theme.id,
            pageKey: page.pageKey,
            route: page.route,
            title: page.title,
            isCustom: page.isCustom,
            isPublished: page.isPublished,
            templateJson: asJson(page.templateJson),
            schemaVersion,
          },
        });
      }
    });

    if (theme.status === "PUBLISHED") {
      await prisma.storeConfiguration.upsert({
        where: { storeId },
        update: {
          templateId: theme.templateSlug,
          draftTemplateId: theme.templateSlug,
          globalTemplate: asJson(validatedSettings),
          navigation: asJson(navValidation.value),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
        create: {
          storeId,
          templateId: theme.templateSlug,
          draftTemplateId: theme.templateSlug,
          globalTemplate: asJson(validatedSettings),
          navigation: asJson(navValidation.value),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
      });
      invalidateStoreDesign(storeId, { source: "action" });
      const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
      if (storeSlug) {
        revalidatePath(`/${storeSlug}`, "layout");
      }
    }

    revalidatePath(`/dashboard/themes/${theme.id}`);
    return { success: true as const, message: "Theme saved." };
  } catch (error) {
    console.error("[saveStoreThemeDraftAction] Error:", error);
    return { success: false as const, message: "Failed to save theme." };
  }
}

export async function publishThemeAction(storeThemeId: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const target = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      include: { pages: true },
    });
    if (!target) {
      return { success: false as const, message: "Theme not found." };
    }

    const access = await canStorePublishTemplate(storeId, target.templateSlug);
    if (!access.allowed) {
      return {
        success: false as const,
        code: access.code,
        requiresUpgrade: Boolean(access.requiresUpgrade),
        upgradeUrl: access.upgradeUrl,
        message: access.reason || "Upgrade required to publish this theme.",
      };
    }

    const snapshotLabel = `Published ${new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}`;

    await prisma.$transaction(async (tx) => {
      await tx.storeThemeVersion.create({
        data: {
          storeThemeId: target.id,
          label: snapshotLabel,
          schemaVersion: target.schemaVersion,
          settingsData: asJson(target.settingsData),
          navigation: asJson(target.navigation),
          headerGroup: asJson(target.headerGroup),
          footerGroup: asJson(target.footerGroup),
          pages: asJson(
            target.pages.map((p) => ({
              pageKey: p.pageKey,
              route: p.route,
              title: p.title,
              isCustom: p.isCustom,
              isPublished: p.isPublished,
              templateJson: p.templateJson,
            })),
          ),
        },
      });

      // Demote any previous live theme FIRST so the partial unique index
      // (one PUBLISHED theme per store) never conflicts.
      await tx.storeTheme.updateMany({
        where: {
          storeId,
          status: "PUBLISHED",
          id: { not: target.id },
        },
        data: { status: "DRAFT" },
      });

      await tx.storeTheme.update({
        where: { id: target.id },
        data: {
          status: "PUBLISHED",
          engineVersion: 2,
          schemaVersion: OS2_SCHEMA_VERSION,
          publishedAt: new Date(),
        },
      });

      await tx.storeConfiguration.upsert({
        where: { storeId },
        update: {
          templateId: target.templateSlug,
          draftTemplateId: target.templateSlug,
          globalTemplate: asJson(target.settingsData),
          navigation: asJson(target.navigation),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
        create: {
          storeId,
          templateId: target.templateSlug,
          draftTemplateId: target.templateSlug,
          globalTemplate: asJson(target.settingsData),
          navigation: asJson(target.navigation),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
      });
    });

    invalidateStoreDesign(storeId, { source: "action" });
    revalidatePath("/dashboard/store-settings/store-appearance/templates");
    revalidatePath(`/dashboard/themes/${storeThemeId}`);
    revalidatePath(`/dashboard/template/${target.templateSlug}`);
    const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
    if (storeSlug) {
      revalidatePath(`/${storeSlug}`, "layout");
    }

    return { success: true as const, message: "Theme published live." };
  } catch (error) {
    console.error("[publishThemeAction] Error:", error);
    return { success: false as const, message: "Failed to publish theme." };
  }
}

export async function rollbackThemeVersionAction(
  storeThemeId: string,
  versionId: string,
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      select: { id: true, templateSlug: true, status: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const rollbackAccess =
      theme.status === "PUBLISHED"
        ? await canStorePublishTemplate(storeId, theme.templateSlug)
        : await canStoreInstallOrEditTemplate(storeId, theme.templateSlug);
    if (!rollbackAccess.allowed) {
      return {
        success: false as const,
        code: rollbackAccess.code,
        requiresUpgrade: Boolean(rollbackAccess.requiresUpgrade),
        upgradeUrl: rollbackAccess.upgradeUrl,
        message:
          rollbackAccess.reason || "Upgrade required to modify this theme.",
      };
    }

    const version = await prisma.storeThemeVersion.findFirst({
      where: { id: versionId, storeThemeId: theme.id },
    });
    if (!version) {
      return { success: false as const, message: "Version snapshot not found." };
    }

    const pages = Array.isArray(version.pages) ? version.pages : [];

    await prisma.$transaction(async (tx) => {
      await tx.storeTheme.update({
        where: { id: theme.id },
        data: {
          schemaVersion: version.schemaVersion,
          settingsData: asJson(version.settingsData),
          navigation: asJson(version.navigation),
          headerGroup: asJson(version.headerGroup),
          footerGroup: asJson(version.footerGroup),
        },
      });

      for (const rawPage of pages) {
        const entry = asRecord(rawPage);
        const pageKey =
          typeof entry.pageKey === "string" ? entry.pageKey : null;
        const route = typeof entry.route === "string" ? entry.route : null;
        if (!pageKey || !route) continue;
        await tx.storeThemePage.upsert({
          where: {
            storeThemeId_pageKey: {
              storeThemeId: theme.id,
              pageKey,
            },
          },
          update: {
            route,
            title:
              typeof entry.title === "string" ? entry.title : "Restored Page",
            isCustom: Boolean(entry.isCustom),
            isPublished: entry.isPublished !== false,
            templateJson: asJson(entry.templateJson ?? {}),
            schemaVersion: version.schemaVersion,
          },
          create: {
            storeThemeId: theme.id,
            pageKey,
            route,
            title:
              typeof entry.title === "string" ? entry.title : "Restored Page",
            isCustom: Boolean(entry.isCustom),
            isPublished: entry.isPublished !== false,
            templateJson: asJson(entry.templateJson ?? {}),
            schemaVersion: version.schemaVersion,
          },
        });
      }
    });

    if (theme.status === "PUBLISHED") {
      await prisma.storeConfiguration.upsert({
        where: { storeId },
        update: {
          templateId: theme.templateSlug,
          draftTemplateId: theme.templateSlug,
          globalTemplate: asJson(version.settingsData),
          navigation: asJson(version.navigation),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
        create: {
          storeId,
          templateId: theme.templateSlug,
          draftTemplateId: theme.templateSlug,
          globalTemplate: asJson(version.settingsData),
          navigation: asJson(version.navigation),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
      });
      invalidateStoreDesign(storeId, { source: "action" });
      const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
      if (storeSlug) {
        revalidatePath(`/${storeSlug}`, "layout");
      }
    }

    revalidatePath(`/dashboard/themes/${theme.id}`);
    return { success: true as const, message: "Restored theme version." };
  } catch (error) {
    console.error("[rollbackThemeVersionAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to restore theme version.",
    };
  }
}

export async function resetStoreThemeToDefaultsAction(storeThemeId: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      include: { pages: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const resetAccess =
      theme.status === "PUBLISHED"
        ? await canStorePublishTemplate(storeId, theme.templateSlug)
        : await canStoreInstallOrEditTemplate(storeId, theme.templateSlug);
    if (!resetAccess.allowed) {
      return {
        success: false as const,
        code: resetAccess.code,
        requiresUpgrade: Boolean(resetAccess.requiresUpgrade),
        upgradeUrl: resetAccess.upgradeUrl,
        message: resetAccess.reason || "Upgrade required to reset this theme.",
      };
    }

    const manifest = resolveOS2ManifestOrDefault(theme.templateSlug);
    const targetSchemaVersion = OS2_SCHEMA_VERSION;

    const factoryPayload = buildFactoryOS2ThemeDefaults(
      manifest,
      theme.pages
        .filter((p) => p.isCustom)
        .map((p) => ({
          pageKey: p.pageKey,
          route: p.route,
          title: p.title,
          isPublished: p.isPublished,
        })),
    );

    const backupLabel = `Before reset · ${new Date().toLocaleDateString(
      "en-US",
      {
        month: "short",
        day: "numeric",
        year: "numeric",
      },
    )}`;

    await prisma.$transaction(async (tx) => {
      await tx.storeThemeVersion.create({
        data: {
          storeThemeId: theme.id,
          label: backupLabel,
          schemaVersion: theme.schemaVersion,
          settingsData: asJson(theme.settingsData),
          navigation: asJson(theme.navigation),
          headerGroup: asJson(theme.headerGroup),
          footerGroup: asJson(theme.footerGroup),
          pages: asJson(
            theme.pages.map((p) => ({
              pageKey: p.pageKey,
              route: p.route,
              title: p.title,
              isCustom: p.isCustom,
              isPublished: p.isPublished,
              templateJson: p.templateJson,
            })),
          ),
        },
      });

      await tx.storeTheme.update({
        where: { id: theme.id },
        data: {
          engineVersion: 2,
          schemaVersion: targetSchemaVersion,
          settingsData: asJson(factoryPayload.settingsData),
          navigation: asJson(factoryPayload.navigation),
          headerGroup: asJson(factoryPayload.headerGroup),
          footerGroup: asJson(factoryPayload.footerGroup),
        },
      });

      for (const page of factoryPayload.pages) {
        await tx.storeThemePage.upsert({
          where: {
            storeThemeId_pageKey: {
              storeThemeId: theme.id,
              pageKey: page.pageKey,
            },
          },
          update: {
            route: page.route,
            title: page.title,
            isCustom: page.isCustom,
            isPublished: page.isPublished,
            templateJson: asJson(page.templateJson),
            schemaVersion: targetSchemaVersion,
          },
          create: {
            storeThemeId: theme.id,
            pageKey: page.pageKey,
            route: page.route,
            title: page.title,
            isCustom: page.isCustom,
            isPublished: page.isPublished,
            templateJson: asJson(page.templateJson),
            schemaVersion: targetSchemaVersion,
          },
        });
      }
    });

    if (theme.status === "PUBLISHED") {
      await prisma.storeConfiguration.upsert({
        where: { storeId },
        update: {
          templateId: theme.templateSlug,
          draftTemplateId: theme.templateSlug,
          globalTemplate: asJson(factoryPayload.settingsData),
          navigation: asJson(factoryPayload.navigation),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
        create: {
          storeId,
          templateId: theme.templateSlug,
          draftTemplateId: theme.templateSlug,
          globalTemplate: asJson(factoryPayload.settingsData),
          navigation: asJson(factoryPayload.navigation),
          schemaVersion: OS2_SCHEMA_VERSION,
        },
      });
      invalidateStoreDesign(storeId, { source: "action" });
      const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
      if (storeSlug) {
        revalidatePath(`/${storeSlug}`, "layout");
      }
    }

    revalidatePath("/dashboard/store-settings/store-appearance/templates");
    revalidatePath(`/dashboard/themes/${theme.id}`);
    return {
      success: true as const,
      message: "Template reset to default settings and sections.",
      data: factoryPayload,
    };
  } catch (error) {
    console.error("[resetStoreThemeToDefaultsAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to reset template to defaults.",
    };
  }
}

export async function resetStoreThemePageToDefaultsAction(
  storeThemeId: string,
  pageKey: string,
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      include: { pages: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const pageResetAccess =
      theme.status === "PUBLISHED"
        ? await canStorePublishTemplate(storeId, theme.templateSlug)
        : await canStoreInstallOrEditTemplate(storeId, theme.templateSlug);
    if (!pageResetAccess.allowed) {
      return {
        success: false as const,
        code: pageResetAccess.code,
        requiresUpgrade: Boolean(pageResetAccess.requiresUpgrade),
        upgradeUrl: pageResetAccess.upgradeUrl,
        message:
          pageResetAccess.reason || "Upgrade required to modify this theme.",
      };
    }

    const existingPage = theme.pages.find((p) => p.pageKey === pageKey);
    const stdMeta = STANDARD_OS2_PAGES.find((p) => p.pageKey === pageKey);
    if (!existingPage && !stdMeta) {
      return { success: false as const, message: "Page not found." };
    }

    const pageRoute = existingPage?.route ?? stdMeta!.route;
    const pageTitle = existingPage?.title ?? stdMeta!.title;
    const isCustom = existingPage?.isCustom ?? false;
    const isPublished = existingPage?.isPublished ?? true;

    const manifest = resolveOS2ManifestOrDefault(theme.templateSlug);
    const targetSchemaVersion = OS2_SCHEMA_VERSION;
    const defaultTemplateJson = buildFactoryOS2PageTemplate(manifest, pageKey);

    const backupLabel = `Before resetting ${pageTitle} · ${new Date().toLocaleDateString(
      "en-US",
      {
        month: "short",
        day: "numeric",
        year: "numeric",
      },
    )}`;

    await prisma.$transaction(async (tx) => {
      await tx.storeThemeVersion.create({
        data: {
          storeThemeId: theme.id,
          label: backupLabel,
          schemaVersion: theme.schemaVersion,
          settingsData: asJson(theme.settingsData),
          navigation: asJson(theme.navigation),
          headerGroup: asJson(theme.headerGroup),
          footerGroup: asJson(theme.footerGroup),
          pages: asJson(
            theme.pages.map((p) => ({
              pageKey: p.pageKey,
              route: p.route,
              title: p.title,
              isCustom: p.isCustom,
              isPublished: p.isPublished,
              templateJson: p.templateJson,
            })),
          ),
        },
      });

      await tx.storeThemePage.upsert({
        where: {
          storeThemeId_pageKey: {
            storeThemeId: theme.id,
            pageKey,
          },
        },
        update: {
          templateJson: asJson(defaultTemplateJson),
          schemaVersion: targetSchemaVersion,
        },
        create: {
          storeThemeId: theme.id,
          pageKey,
          route: pageRoute,
          title: pageTitle,
          isCustom,
          isPublished,
          templateJson: asJson(defaultTemplateJson),
          schemaVersion: targetSchemaVersion,
        },
      });
    });

    if (theme.status === "PUBLISHED") {
      invalidateStoreDesign(storeId, { source: "action" });
      const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
      if (storeSlug) {
        revalidatePath(`/${storeSlug}`, "layout");
      }
    }

    revalidatePath(`/dashboard/themes/${theme.id}`);
    return {
      success: true as const,
      message: `Restored "${pageTitle}" to default sections and styles.`,
      data: {
        pageKey,
        title: pageTitle,
        templateJson: defaultTemplateJson,
      },
    };
  } catch (error) {
    console.error("[resetStoreThemePageToDefaultsAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to reset active page to defaults.",
    };
  }
}

export async function createCustomThemePageAction(
  storeThemeId: string,
  input: { title: string; slug: string },
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      select: { id: true, templateSlug: true, status: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const createPageAccess =
      theme.status === "PUBLISHED"
        ? await canStorePublishTemplate(storeId, theme.templateSlug)
        : await canStoreInstallOrEditTemplate(storeId, theme.templateSlug);
    if (!createPageAccess.allowed) {
      return {
        success: false as const,
        code: createPageAccess.code,
        requiresUpgrade: Boolean(createPageAccess.requiresUpgrade),
        upgradeUrl: createPageAccess.upgradeUrl,
        message:
          createPageAccess.reason || "Upgrade required to modify this theme.",
      };
    }

    const title = input.title.trim().slice(0, 60);
    const slug = input.slug.trim().toLowerCase();

    if (!title) {
      return { success: false as const, message: "Page title is required." };
    }
    if (!CUSTOM_PAGE_SLUG_REGEX.test(slug) || slug.length < 2 || slug.length > 64) {
      return {
        success: false as const,
        message: "Slug must be 2-64 lowercase alphanumeric or hyphen characters.",
      };
    }
    if (RESERVED_CUSTOM_PAGE_SLUGS.has(slug)) {
      return {
        success: false as const,
        message: `"${slug}" is a reserved storefront route.`,
      };
    }

    const pageKey = `page:${slug}`;
    const route = `/pages/${slug}`;

    const existing = await prisma.storeThemePage.findFirst({
      where: { storeThemeId: theme.id, OR: [{ pageKey }, { route }] },
      select: { id: true },
    });
    if (existing) {
      return {
        success: false as const,
        message: `A page at "${route}" already exists in this theme.`,
      };
    }

    const manifest = resolveOS2ManifestOrDefault(theme.templateSlug);
    const initialJson = manifest.defaultCustomPageTemplate;

    const created = await prisma.storeThemePage.create({
      data: {
        storeThemeId: theme.id,
        pageKey,
        route,
        title,
        isCustom: true,
        isPublished: true,
        templateJson: asJson(initialJson),
        schemaVersion: OS2_SCHEMA_VERSION,
      },
      select: {
        id: true,
        pageKey: true,
        route: true,
        title: true,
        isCustom: true,
        isPublished: true,
        templateJson: true,
      },
    });

    if (theme.status === "PUBLISHED") {
      invalidateStoreDesign(storeId, { source: "action" });
      const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
      if (storeSlug) {
        revalidatePath(`/${storeSlug}`, "layout");
      }
    }

    revalidatePath(`/dashboard/themes/${theme.id}`);
    return { success: true as const, page: created };
  } catch (error) {
    console.error("[createCustomThemePageAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to create custom page.",
    };
  }
}

export async function updateCustomThemePageAction(
  storeThemeId: string,
  pageKey: string,
  input: { title?: string; isPublished?: boolean },
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      select: { id: true, templateSlug: true, status: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const updatePageAccess =
      theme.status === "PUBLISHED"
        ? await canStorePublishTemplate(storeId, theme.templateSlug)
        : await canStoreInstallOrEditTemplate(storeId, theme.templateSlug);
    if (!updatePageAccess.allowed) {
      return {
        success: false as const,
        code: updatePageAccess.code,
        requiresUpgrade: Boolean(updatePageAccess.requiresUpgrade),
        upgradeUrl: updatePageAccess.upgradeUrl,
        message:
          updatePageAccess.reason || "Upgrade required to modify this theme.",
      };
    }

    const page = await prisma.storeThemePage.findUnique({
      where: { storeThemeId_pageKey: { storeThemeId: theme.id, pageKey } },
      select: { id: true, isCustom: true },
    });
    if (!page || !page.isCustom) {
      return {
        success: false as const,
        message: "Custom page not found.",
      };
    }

    const updated = await prisma.storeThemePage.update({
      where: { id: page.id },
      data: {
        ...(input.title !== undefined
          ? { title: input.title.trim().slice(0, 60) || "Untitled Page" }
          : {}),
        ...(input.isPublished !== undefined
          ? { isPublished: input.isPublished }
          : {}),
      },
      select: {
        id: true,
        pageKey: true,
        route: true,
        title: true,
        isCustom: true,
        isPublished: true,
      },
    });

    if (theme.status === "PUBLISHED") {
      invalidateStoreDesign(storeId, { source: "action" });
      const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
      if (storeSlug) {
        revalidatePath(`/${storeSlug}`, "layout");
      }
    }

    revalidatePath(`/dashboard/themes/${theme.id}`);
    return { success: true as const, page: updated };
  } catch (error) {
    console.error("[updateCustomThemePageAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to update custom page.",
    };
  }
}

export async function deleteCustomThemePageAction(
  storeThemeId: string,
  pageKey: string,
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false as const, message: auth.error };
    }
    const storeId = auth.store.id;
    await assertStoreNotSuspended(storeId);

    const theme = await prisma.storeTheme.findFirst({
      where: { id: storeThemeId, storeId },
      select: { id: true, templateSlug: true, status: true },
    });
    if (!theme) {
      return { success: false as const, message: "Theme not found." };
    }

    const deletePageAccess =
      theme.status === "PUBLISHED"
        ? await canStorePublishTemplate(storeId, theme.templateSlug)
        : await canStoreInstallOrEditTemplate(storeId, theme.templateSlug);
    if (!deletePageAccess.allowed) {
      return {
        success: false as const,
        code: deletePageAccess.code,
        requiresUpgrade: Boolean(deletePageAccess.requiresUpgrade),
        upgradeUrl: deletePageAccess.upgradeUrl,
        message:
          deletePageAccess.reason || "Upgrade required to modify this theme.",
      };
    }

    const page = await prisma.storeThemePage.findUnique({
      where: { storeThemeId_pageKey: { storeThemeId: theme.id, pageKey } },
      select: { id: true, isCustom: true },
    });
    if (!page || !page.isCustom) {
      return {
        success: false as const,
        message: "Only custom pages can be deleted.",
      };
    }

    await prisma.storeThemePage.delete({ where: { id: page.id } });
    if (theme.status === "PUBLISHED") {
      invalidateStoreDesign(storeId, { source: "action" });
      const storeSlug = await resolveStoreSlug(storeId, auth.store.slug);
      if (storeSlug) {
        revalidatePath(`/${storeSlug}`, "layout");
      }
    }

    revalidatePath(`/dashboard/themes/${theme.id}`);
    return { success: true as const };
  } catch (error) {
    console.error("[deleteCustomThemePageAction] Error:", error);
    return {
      success: false as const,
      message: "Failed to delete custom page.",
    };
  }
}
