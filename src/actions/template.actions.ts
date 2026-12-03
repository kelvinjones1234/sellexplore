"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { requireAuthStore } from "@/src/lib/auth";
import { invalidateStoreDesign } from "@/src/lib/cache/invalidate";
import { assertStoreNotSuspended } from "@/src/lib/store-suspension";
import {
  parsePayloadJson,
  validateLayout,
  validateNavigation,
  validateGlobalTemplate,
} from "@/src/lib/validate-payload";
import { CURRENT_SCHEMA_VERSION, migrateLayout, migrateNavigation, migrateGlobalTemplate } from "@/src/lib/schema-version";
import { canStoreUseTemplate } from "@/src/lib/template-access";
import { portLayoutToTargetTheme } from "@/src/lib/ast-portability";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import { isOS2Manifest } from "@/src/templates/template.types";
import { DEFAULT_THEME_NAVIGATION } from "@/src/lib/os2-theme-defaults";

const LEGACY_ROUTE_TO_PAGE_KEY: Record<string, string> = {
  "/": "home",
  "/about": "about",
  "/categories": "categories-index",
  "/categories/[slug]": "category-detail",
  "/product/[id]": "product-detail",
};

function resolveLegacyPageKey(route: string): string {
  if (route in LEGACY_ROUTE_TO_PAGE_KEY) {
    return LEGACY_ROUTE_TO_PAGE_KEY[route];
  }
  const clean = route.replace(/^\/+/, "").replace(/[^a-z0-9/_-]+/gi, "-");
  return `page:${clean || "home"}`;
}

async function syncPublishedStoreTheme(
  tx: Prisma.TransactionClient,
  params: {
    storeId: string;
    templateSlug: string;
    settingsData: unknown;
    navigation: unknown;
    publishedAt: Date;
    pages: { route: string; name: string; layout: unknown }[];
  },
) {
  const manifest = getTemplateManifest(params.templateSlug);
  const existing = await tx.storeTheme.findFirst({
    where: { storeId: params.storeId, status: "PUBLISHED" },
    select: { id: true },
  });

  const themeId = existing
    ? existing.id
    : (
        await tx.storeTheme.create({
          data: {
            storeId: params.storeId,
            templateSlug: params.templateSlug,
            name: manifest.name,
            status: "PUBLISHED",
            engineVersion: 1,
            schemaVersion: CURRENT_SCHEMA_VERSION,
            settingsData: asJson(params.settingsData ?? {}),
            navigation: asJson(Array.isArray(params.navigation) ? params.navigation : []),
            headerGroup: asJson({}),
            footerGroup: asJson({}),
            publishedAt: params.publishedAt,
          },
          select: { id: true },
        })
      ).id;

  if (existing) {
    await tx.storeTheme.update({
      where: { id: existing.id },
      data: {
        templateSlug: params.templateSlug,
        name: manifest.name,
        engineVersion: 1,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        settingsData: asJson(params.settingsData ?? {}),
        navigation: asJson(Array.isArray(params.navigation) ? params.navigation : []),
        headerGroup: asJson({}),
        footerGroup: asJson({}),
        publishedAt: params.publishedAt,
      },
    });
  }

  for (const page of params.pages) {
    const pageKey = resolveLegacyPageKey(page.route);
    await tx.storeThemePage.upsert({
      where: {
        storeThemeId_pageKey: {
          storeThemeId: themeId,
          pageKey,
        },
      },
      update: {
        route: page.route,
        title: page.name,
        isCustom: page.route.startsWith("/pages/"),
        isPublished: true,
        templateJson: asJson(page.layout ?? {}),
        schemaVersion: CURRENT_SCHEMA_VERSION,
      },
      create: {
        storeThemeId: themeId,
        pageKey,
        route: page.route,
        title: page.name,
        isCustom: page.route.startsWith("/pages/"),
        isPublished: true,
        templateJson: asJson(page.layout ?? {}),
        schemaVersion: CURRENT_SCHEMA_VERSION,
      },
    });
  }
}

// Prisma types JsonValue includes null, but the write-side InputJsonValue does
// not, so values read back from Json columns need a cast when written again.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const asJson = (value: unknown): any => value as any;

// ─── 1. SAVE STORE DRAFT (Seller saving their in-progress design) ───
// The builder autosaves to draft fields; nothing reaches the live storefront
// until the seller publishes.
export async function saveTemplateDraftAction(
  templateSlug: string,
  route: string,
  pageName: string,
  layoutPayloadStr: string,
  globalTemplatePayloadStr: string,
  navigationPayloadStr?: string,
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return {
        success: false,
        message:
          auth.code === "NO_STORE"
            ? "You must create a store before saving a design!"
            : auth.error,
      };
    }

    const realStoreId = auth.store.id;
    await assertStoreNotSuspended(realStoreId);

    const access = await canStoreUseTemplate(realStoreId, templateSlug);
    if (!access.allowed) {
      return {
        success: false,
        code: access.code,
        requiresUpgrade: Boolean(access.requiresUpgrade),
        upgradeUrl: access.upgradeUrl,
        message: access.reason || "Template is not available.",
      };
    }

    // Server-side validation of everything the client sends. The builder also
    // sanitizes client-side, but that can be bypassed by calling this action
    // directly, so every payload is re-checked here at the trust boundary.
    const parsedLayout = parsePayloadJson(layoutPayloadStr, "Layout");
    if (!parsedLayout.ok) return { success: false, message: parsedLayout.error };
    const parsedGlobalTemplate = parsePayloadJson(globalTemplatePayloadStr, "GlobalTemplate");
    if (!parsedGlobalTemplate.ok) return { success: false, message: parsedGlobalTemplate.error };
    const parsedNavigation =
      navigationPayloadStr === undefined || navigationPayloadStr === null
        ? { ok: true as const, value: undefined }
        : parsePayloadJson<unknown>(navigationPayloadStr, "Navigation");
    if (!parsedNavigation.ok) {
      return { success: false, message: parsedNavigation.error };
    }

    const validatedLayout = validateLayout(parsedLayout.value);
    if (!validatedLayout.ok) {
      return { success: false, message: validatedLayout.error };
    }
    const validatedGlobalTemplate = validateGlobalTemplate(parsedGlobalTemplate.value);
    if (!validatedGlobalTemplate.ok) {
      return { success: false, message: validatedGlobalTemplate.error };
    }
    const validatedNavigation =
      parsedNavigation.value === undefined
        ? undefined
        : validateNavigation(parsedNavigation.value);
    if (validatedNavigation && !validatedNavigation.ok) {
      return { success: false, message: validatedNavigation.error };
    }

    const layoutPayload = validatedLayout.value;
    const globalTemplatePayload = validatedGlobalTemplate.value;
    const navigationPayload = validatedNavigation?.value;

    // Atomically save draft configuration & page layout without mutating the
    // live storefront `templateId` until the seller explicitly publishes.
    await prisma.$transaction(async (tx) => {
      const storeConfig = await tx.storeConfiguration.upsert({
        where: { storeId: realStoreId },
        update: {
          draftTemplateId: templateSlug,
          draftGlobalTemplate: asJson(globalTemplatePayload),
          schemaVersion: CURRENT_SCHEMA_VERSION,
          ...(navigationPayload !== undefined
            ? { draftNavigation: asJson(navigationPayload) }
            : {}),
        },
        create: {
          storeId: realStoreId,
          templateId: templateSlug,
          draftTemplateId: templateSlug,
          draftGlobalTemplate: asJson(globalTemplatePayload),
          schemaVersion: CURRENT_SCHEMA_VERSION,
          draftNavigation: asJson(navigationPayload ?? []),
        },
      });

      await tx.storePage.upsert({
        where: {
          storeConfigurationId_route: {
            storeConfigurationId: storeConfig.id,
            route: route,
          },
        },
        update: {
          draftLayout: asJson(layoutPayload),
          name: pageName,
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
        create: {
          storeConfigurationId: storeConfig.id,
          route: route,
          name: pageName,
          layout: asJson(layoutPayload),
          draftLayout: asJson(layoutPayload),
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
      });
    });

    return { success: true, message: "Draft saved." };
  } catch (error) {
    console.error("[saveTemplateDraftAction] Database Error Saving Draft:", error);
    return { success: false, message: "Failed to save draft." };
  }
}

// ─── 2. PUBLISH DRAFT → LIVE (promotes every page + theme + navigation) ───
export async function publishTemplateAction(templateSlug: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return {
        success: false,
        message:
          auth.code === "NO_STORE"
            ? "You must create a store before publishing a design!"
            : auth.error,
      };
    }

    await assertStoreNotSuspended(auth.store.id);

    const storeConfig = await prisma.storeConfiguration.findUnique({
      where: { storeId: auth.store.id },
      include: { pages: true },
    });

    if (!storeConfig) {
      return { success: false, message: "No draft found to publish." };
    }

    const targetTemplateSlug =
      templateSlug ||
      storeConfig.draftTemplateId ||
      storeConfig.templateId ||
      DEFAULT_TEMPLATE_ID;

    const access = await canStoreUseTemplate(auth.store.id, targetTemplateSlug);
    if (!access.allowed) {
      return {
        success: false,
        code: access.code,
        requiresUpgrade: Boolean(access.requiresUpgrade),
        upgradeUrl: access.upgradeUrl,
        message: access.reason || "Cannot publish an unavailable template.",
      };
    }

    // Re-validate every stored draft before it reaches the live storefront.
    // Drafts that are empty/null fall back to the live value; non-empty drafts
    // must pass the same validation as saveTemplateDraftAction or publish is aborted.
    const isEmptyGlobalTemplate =
      !storeConfig.draftGlobalTemplate ||
      (typeof storeConfig.draftGlobalTemplate === "object" &&
        Object.keys(storeConfig.draftGlobalTemplate).length === 0);
    const isEmptyNav =
      !Array.isArray(storeConfig.draftNavigation) ||
      storeConfig.draftNavigation.length === 0;

    let globalTemplateToPublish: unknown = storeConfig.globalTemplate;
    let navToPublish: unknown = storeConfig.navigation;
    if (!isEmptyGlobalTemplate) {
      const validatedGlobalTemplate = validateGlobalTemplate(
        storeConfig.draftGlobalTemplate,
      );
      if (!validatedGlobalTemplate.ok) {
        return {
          success: false,
          message: `Cannot publish: ${validatedGlobalTemplate.error}`,
        };
      }
      globalTemplateToPublish = validatedGlobalTemplate.value;
    }
    if (!isEmptyNav) {
      const validatedNav = validateNavigation(storeConfig.draftNavigation);
      if (!validatedNav.ok) {
        return {
          success: false,
          message: `Cannot publish: ${validatedNav.error}`,
        };
      }
      navToPublish = validatedNav.value;
    }

    const validatedPageLayouts = new Map<string, unknown>();
    for (const page of storeConfig.pages) {
      const isEmptyLayout =
        !page.draftLayout ||
        (typeof page.draftLayout === "object" &&
          !Array.isArray(page.draftLayout) &&
          Object.keys(page.draftLayout).length === 0);
      if (isEmptyLayout) continue;
      const validated = validateLayout(page.draftLayout);
      if (!validated.ok) {
        return {
          success: false,
          message: `Cannot publish: invalid layout on "${page.name}". ${validated.error}`,
        };
      }
      validatedPageLayouts.set(page.route, validated.value);
    }

    const publishedPages = storeConfig.pages
      .filter((page) => validatedPageLayouts.has(page.route))
      .map((page) => ({
        route: page.route,
        name: page.name,
        layout: asJson(validatedPageLayouts.get(page.route)),
        schemaVersion: CURRENT_SCHEMA_VERSION,
      }));

    const allSyncedThemePages = storeConfig.pages.map((page) => ({
      route: page.route,
      name: page.name,
      layout: validatedPageLayouts.has(page.route)
        ? validatedPageLayouts.get(page.route)
        : page.layout,
    }));

    // Atomically promote draft template/theme/nav/pages and snapshot version.
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.storeConfiguration.update({
        where: { id: storeConfig.id },
        data: {
          globalTemplate: asJson(globalTemplateToPublish),
          navigation: asJson(navToPublish),
          templateId: targetTemplateSlug,
          draftTemplateId: targetTemplateSlug,
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
      });

      for (const page of publishedPages) {
        await tx.storePage.update({
          where: {
            storeConfigurationId_route: {
              storeConfigurationId: storeConfig.id,
              route: page.route,
            },
          },
          data: {
            layout: page.layout,
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      }

      await syncPublishedStoreTheme(tx, {
        storeId: auth.store.id,
        templateSlug: targetTemplateSlug,
        settingsData: globalTemplateToPublish,
        navigation: navToPublish,
        publishedAt: now,
        pages: allSyncedThemePages,
      });

      await tx.designVersion.create({
        data: {
          storeConfigurationId: storeConfig.id,
          templateId: targetTemplateSlug,
          name: `Published ${now.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })} · ${now.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          })}`,
          globalTemplate: asJson(globalTemplateToPublish),
          navigation: asJson(navToPublish),
          pages: publishedPages,
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
      });
    });

    // The live storefront changed: purge cached store design + any cached path.
    invalidateStoreDesign(auth.store.id, { source: "action" });
    let storeSlug = auth.store.slug;
    if (!storeSlug) {
      const storeRow = await prisma.store.findUnique({
        where: { id: auth.store.id },
        select: { slug: true },
      });
      storeSlug = storeRow?.slug ?? null;
    }
    if (storeSlug) {
      revalidatePath(`/${storeSlug}`);
    }

    return {
      success: true,
      message: "Design published to your live storefront!",
    };
  } catch (error) {
    console.error("[publishTemplateAction] Database Error Publishing:", error);
    return { success: false, message: "Failed to publish design." };
  }
}

// ─── 3. LIST PUBLISHED VERSIONS (for rollback) ───
export async function getDesignVersionsAction() {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      if (auth.code === "NO_STORE") return { success: true, versions: [] };
      return { success: false, message: auth.error, versions: [] };
    }

    const storeConfig = await prisma.storeConfiguration.findUnique({
      where: { storeId: auth.store.id },
    });
    if (!storeConfig) return { success: true, versions: [] };

    const versions = await prisma.designVersion.findMany({
      where: { storeConfigurationId: storeConfig.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, name: true, createdAt: true },
    });

    return {
      success: true,
      versions: versions.map((v) => ({
        id: v.id,
        name: v.name,
        createdAt: v.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error("[getDesignVersionsAction] Failed to fetch versions:", error);
    return { success: false, message: "Failed to fetch versions.", versions: [] };
  }
}

// ─── 4. ROLLBACK TO A PUBLISHED VERSION ───
export async function rollbackDesignAction(versionId: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return {
        success: false,
        message: auth.code === "NO_STORE" ? "Store not found." : auth.error,
      };
    }

    await assertStoreNotSuspended(auth.store.id);

    const storeConfig = await prisma.storeConfiguration.findUnique({
      where: { storeId: auth.store.id },
    });
    if (!storeConfig) {
      return { success: false, message: "No configuration found." };
    }

    const version = await prisma.designVersion.findFirst({
      where: { id: versionId, storeConfigurationId: storeConfig.id },
    });
    if (!version) {
      return { success: false, message: "Version not found." };
    }

    // Restore live global template + navigation from the snapshot, migrating
    // any older snapshot so rollback never reintroduces a stale shape.
    const restoredGlobalTemplate = migrateGlobalTemplate(
      version.globalTemplate,
      version.schemaVersion,
    );
    const restoredNav = migrateNavigation(
      version.navigation,
      version.schemaVersion,
    );

    let restoredTemplateId = storeConfig.templateId;
    if (version.templateId) {
      if (isRegisteredTemplate(version.templateId)) {
        restoredTemplateId = version.templateId;
      } else {
        const versionAccess = await canStoreUseTemplate(
          auth.store.id,
          version.templateId,
        );
        if (versionAccess.allowed) {
          restoredTemplateId = version.templateId;
        }
      }
    }

    const pages =
      (version.pages as Array<{
        route: string;
        name: string;
        layout: unknown;
        schemaVersion?: number;
      }>) || [];

    const restoredThemePages: { route: string; name: string; layout: unknown }[] =
      [];

    await prisma.$transaction(async (tx) => {
      await tx.storeConfiguration.update({
        where: { id: storeConfig.id },
        data: {
          globalTemplate: asJson(restoredGlobalTemplate),
          navigation: asJson(restoredNav),
          ...(restoredTemplateId ? { templateId: restoredTemplateId } : {}),
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
      });

      for (const page of pages) {
        const restoredLayout = migrateLayout(
          page.layout,
          page.schemaVersion ?? version.schemaVersion,
        );
        restoredThemePages.push({
          route: page.route,
          name: page.name,
          layout: restoredLayout,
        });
        await tx.storePage.upsert({
          where: {
            storeConfigurationId_route: {
              storeConfigurationId: storeConfig.id,
              route: page.route,
            },
          },
          update: {
            layout: asJson(restoredLayout),
            name: page.name,
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
          create: {
            storeConfigurationId: storeConfig.id,
            route: page.route,
            name: page.name,
            layout: asJson(restoredLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      }

      await syncPublishedStoreTheme(tx, {
        storeId: auth.store.id,
        templateSlug: restoredTemplateId || DEFAULT_TEMPLATE_ID,
        settingsData: restoredGlobalTemplate,
        navigation: restoredNav,
        publishedAt: new Date(),
        pages: restoredThemePages,
      });
    });

    // The live storefront changed: purge cached store design + any cached path.
    invalidateStoreDesign(auth.store.id, { source: "action" });
    let storeSlug = auth.store.slug;
    if (!storeSlug) {
      const storeRow = await prisma.store.findUnique({
        where: { id: auth.store.id },
        select: { slug: true },
      });
      storeSlug = storeRow?.slug ?? null;
    }
    if (storeSlug) {
      revalidatePath(`/${storeSlug}`);
    }

    return {
      success: true,
      message: "Rolled back to the selected published version.",
    };
  } catch (error) {
    console.error("[rollbackDesignAction] Database Error Rolling Back:", error);
    return { success: false, message: "Failed to roll back design." };
  }
}

// ─── 5. FETCH STORE DESIGN (For rendering the builder — returns drafts) ───
// The builder edits a draft that is separate from the live storefront. When a
// draft exists it takes priority; otherwise fall back to the live values so a
// fresh store still hydrates the canvas with something.
export async function getStoreDesignAction(storeId: string, route: string = "/") {
  try {
    const auth = await requireAuthStore();
    if (!auth.success || auth.store.id !== storeId) {
      return { theme: null, layout: null, navigation: null };
    }

    const storeConfig = await prisma.storeConfiguration.findUnique({
      where: { storeId: storeId },
      include: {
        pages: {
          where: { route: route },
          take: 1,
        },
      },
    });

    if (!storeConfig) {
      return { theme: null, layout: null, navigation: null };
    }

    const hasDraftGlobalTemplate =
      storeConfig.draftGlobalTemplate &&
      typeof storeConfig.draftGlobalTemplate === "object" &&
      Object.keys(storeConfig.draftGlobalTemplate).length > 0;
    const hasDraftNav =
      Array.isArray(storeConfig.draftNavigation) &&
      storeConfig.draftNavigation.length > 0;

    const page = storeConfig.pages[0];
    const hasDraftLayout =
      page?.draftLayout &&
      typeof page.draftLayout === "object" &&
      Object.keys(page.draftLayout).length > 0;

    const pageVersion = page?.schemaVersion ?? storeConfig.schemaVersion;

    return {
      theme: migrateGlobalTemplate(
        hasDraftGlobalTemplate
          ? storeConfig.draftGlobalTemplate
          : storeConfig.globalTemplate,
        storeConfig.schemaVersion,
      ),
      layout: migrateLayout(
        hasDraftLayout ? page?.draftLayout : page?.layout || null,
        pageVersion,
      ),
      navigation: migrateNavigation(
        hasDraftNav
          ? storeConfig.draftNavigation
          : storeConfig.navigation || null,
        storeConfig.schemaVersion,
      ),
      templateId: storeConfig.draftTemplateId ?? storeConfig.templateId,
      liveTemplateId: storeConfig.templateId,
      draftTemplateId: storeConfig.draftTemplateId,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
  } catch (error) {
    console.error("[getStoreDesignAction] Failed to fetch store design:", error);
    return { theme: null, layout: null, navigation: null };
  }
}

// ─── 6. SWITCH DRAFT TEMPLATE (transactional AST port across saved pages) ─
export async function switchStoreTemplateDraftAction(targetTemplateSlug: string) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return {
        success: false,
        message:
          auth.code === "NO_STORE"
            ? "You must create a store before switching templates."
            : auth.error,
      };
    }

    await assertStoreNotSuspended(auth.store.id);

    const access = await canStoreUseTemplate(auth.store.id, targetTemplateSlug);
    if (!access.allowed) {
      return {
        success: false,
        code: access.code,
        requiresUpgrade: Boolean(access.requiresUpgrade),
        upgradeUrl: access.upgradeUrl,
        message: access.reason || "Template is not available.",
      };
    }

    const targetManifest = getTemplateManifest(targetTemplateSlug);
    if (isOS2Manifest(targetManifest)) {
      return {
        success: false,
        message: "OS 2.0 themes are installed and customized via the Theme Library.",
      };
    }
    const storeConfig = await prisma.storeConfiguration.findUnique({
      where: { storeId: auth.store.id },
      include: { pages: true },
    });

    if (!storeConfig) {
      const initialBrand = targetManifest.brandDefaults;
      const initialHomeLayout = {
        pageSections: { ...targetManifest.defaultSections },
      };
      await prisma.$transaction(async (tx) => {
        const createdConfig = await tx.storeConfiguration.create({
          data: {
            storeId: auth.store.id,
            templateId: targetTemplateSlug,
            draftTemplateId: targetTemplateSlug,
            draftGlobalTemplate: asJson(initialBrand),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
        await tx.storePage.create({
          data: {
            storeConfigurationId: createdConfig.id,
            route: "/",
            name: "Home",
            layout: asJson(initialHomeLayout),
            draftLayout: asJson(initialHomeLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      });
      invalidateStoreDesign(auth.store.id, { source: "action" });
      return {
        success: true,
        templateId: targetTemplateSlug,
        portedBrand: initialBrand,
      };
    }

    const hasDraftBrand =
      storeConfig.draftGlobalTemplate &&
      typeof storeConfig.draftGlobalTemplate === "object" &&
      Object.keys(storeConfig.draftGlobalTemplate).length > 0;
    const currentBrand = migrateGlobalTemplate(
      hasDraftBrand
        ? storeConfig.draftGlobalTemplate
        : storeConfig.globalTemplate,
      storeConfig.schemaVersion,
    );

    // Carry over vendor brand identity (colors, fonts, radius, navbar height)
    // onto the new template while cleanly initializing target defaultSections.
    const { portedBrand } = portLayoutToTargetTheme({
      currentLayout: null,
      currentBrand,
      targetTemplate: targetManifest,
    });

    await prisma.$transaction(async (tx) => {
      await tx.storeConfiguration.update({
        where: { id: storeConfig.id },
        data: {
          draftTemplateId: targetTemplateSlug,
          draftGlobalTemplate: asJson(portedBrand),
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
      });

      const hasHomePage = storeConfig.pages.some((p) => p.route === "/");
      if (!hasHomePage) {
        const initialHomeLayout = {
          pageSections: { ...targetManifest.defaultSections },
        };
        await tx.storePage.create({
          data: {
            storeConfigurationId: storeConfig.id,
            route: "/",
            name: "Home",
            layout: asJson({}),
            draftLayout: asJson(initialHomeLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      }

      for (const page of storeConfig.pages) {
        const hasDraftLayout =
          page.draftLayout &&
          typeof page.draftLayout === "object" &&
          Object.keys(page.draftLayout).length > 0;
        const sourceLayout = migrateLayout(
          hasDraftLayout ? page.draftLayout : page.layout,
          page.schemaVersion ?? storeConfig.schemaVersion,
        );
        const { portedLayout } = portLayoutToTargetTheme({
          currentLayout: sourceLayout,
          currentBrand,
          targetTemplate: targetManifest,
        });
        await tx.storePage.update({
          where: { id: page.id },
          data: {
            draftLayout: asJson(portedLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      }
    });

    return {
      success: true,
      templateId: targetTemplateSlug,
      portedBrand,
    };
  } catch (error) {
    console.error("[switchStoreTemplateDraftAction] Failed to switch template:", error);
    return { success: false, message: "Failed to switch template." };
  }
}

export async function resetLegacyTemplateDraftAction(
  templateSlug: string,
  route?: string,
  pageName?: string,
) {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return {
        success: false,
        message:
          auth.code === "NO_STORE"
            ? "You must create a store before resetting a template!"
            : auth.error,
      };
    }

    const realStoreId = auth.store.id;
    await assertStoreNotSuspended(realStoreId);

    const resolvedSlug =
      templateSlug && isRegisteredTemplate(templateSlug)
        ? templateSlug
        : DEFAULT_TEMPLATE_ID;

    const access = await canStoreUseTemplate(realStoreId, resolvedSlug);
    if (!access.allowed) {
      return {
        success: false,
        code: access.code,
        requiresUpgrade: Boolean(access.requiresUpgrade),
        upgradeUrl: access.upgradeUrl,
        message: access.reason || "Template is not available.",
      };
    }

    const manifest = getTemplateManifest(resolvedSlug);
    const defaultBrand = { ...manifest.brandDefaults };
    const defaultNav = DEFAULT_THEME_NAVIGATION.map((item) => ({ ...item }));
    const defaultLayout = {
      pageSections: structuredClone(manifest.defaultSections),
    };

    if (route) {
      await prisma.$transaction(async (tx) => {
        const storeConfig = await tx.storeConfiguration.upsert({
          where: { storeId: realStoreId },
          update: {},
          create: {
            storeId: realStoreId,
            templateId: resolvedSlug,
            draftTemplateId: resolvedSlug,
            globalTemplate: asJson(defaultBrand),
            draftGlobalTemplate: asJson(defaultBrand),
            navigation: asJson(defaultNav),
            draftNavigation: asJson(defaultNav),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
          select: { id: true },
        });

        await tx.storePage.upsert({
          where: {
            storeConfigurationId_route: {
              storeConfigurationId: storeConfig.id,
              route,
            },
          },
          update: {
            draftLayout: asJson(defaultLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
          create: {
            storeConfigurationId: storeConfig.id,
            route,
            name: pageName || "Page",
            layout: asJson({}),
            draftLayout: asJson(defaultLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      });

      return {
        success: true,
        message: `${pageName || "Page"} draft reset to defaults.`,
      };
    }

    await prisma.$transaction(async (tx) => {
      const storeConfig = await tx.storeConfiguration.upsert({
        where: { storeId: realStoreId },
        update: {
          draftTemplateId: resolvedSlug,
          draftGlobalTemplate: asJson(defaultBrand),
          draftNavigation: asJson(defaultNav),
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
        create: {
          storeId: realStoreId,
          templateId: resolvedSlug,
          draftTemplateId: resolvedSlug,
          globalTemplate: asJson(defaultBrand),
          draftGlobalTemplate: asJson(defaultBrand),
          navigation: asJson(defaultNav),
          draftNavigation: asJson(defaultNav),
          schemaVersion: CURRENT_SCHEMA_VERSION,
        },
        select: { id: true },
      });

      const existingPages = await tx.storePage.findMany({
        where: { storeConfigurationId: storeConfig.id },
        select: { id: true, route: true },
      });

      const hasHome = existingPages.some((p) => p.route === "/");
      if (!hasHome) {
        await tx.storePage.create({
          data: {
            storeConfigurationId: storeConfig.id,
            route: "/",
            name: "Home",
            layout: asJson({}),
            draftLayout: asJson(defaultLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      }

      for (const page of existingPages) {
        await tx.storePage.update({
          where: { id: page.id },
          data: {
            draftLayout: asJson(defaultLayout),
            schemaVersion: CURRENT_SCHEMA_VERSION,
          },
        });
      }
    });

    return {
      success: true,
      message: "Template draft reset to defaults.",
    };
  } catch (error) {
    console.error("[resetLegacyTemplateDraftAction] Failed to reset template:", error);
    return {
      success: false,
      message: "Failed to reset template draft.",
    };
  }
}