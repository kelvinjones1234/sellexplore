"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { requireAuthStore } from "@/src/lib/auth";
import {
  parsePayloadJson,
  validateLayout,
  validateNavigation,
  validateGlobalTemplate,
} from "@/src/lib/validate-payload";
import { CURRENT_SCHEMA_VERSION, migrateLayout, migrateNavigation, migrateGlobalTemplate } from "@/src/lib/schema-version";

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

    // Upsert the Store Configuration, storing the *draft* template & navigation.
    const storeConfig = await prisma.storeConfiguration.upsert({
      where: { storeId: realStoreId },
      update: {
        draftGlobalTemplate: asJson(globalTemplatePayload),
        templateId: templateSlug,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        ...(navigationPayload !== undefined
          ? { draftNavigation: asJson(navigationPayload) }
          : {}),
      },
      create: {
        storeId: realStoreId,
        draftGlobalTemplate: asJson(globalTemplatePayload),
        templateId: templateSlug,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        draftNavigation: asJson(navigationPayload ?? []),
      },
    });

    // Upsert the specific Store Page *draft* layout for this route.
    await prisma.storePage.upsert({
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

    const storeConfig = await prisma.storeConfiguration.findUnique({
      where: { storeId: auth.store.id },
      include: { pages: true },
    });

    if (!storeConfig) {
      return { success: false, message: "No draft found to publish." };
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

    // Promote draft fields to their live counterparts.
    await prisma.storeConfiguration.update({
      where: { id: storeConfig.id },
      data: {
        globalTemplate: asJson(globalTemplateToPublish),
        navigation: asJson(navToPublish),
        templateId: templateSlug,
        schemaVersion: CURRENT_SCHEMA_VERSION,
      },
    });

    // Promote each page's draft layout (using the sanitized, validated value
    // so unknown keys never reach the live storefront). Pages with an empty
    // draft are left untouched so a fresh store's live layout isn't erased.
    const publishedPages = storeConfig.pages
      .filter((page) => validatedPageLayouts.has(page.route))
      .map((page) => ({
        route: page.route,
        name: page.name,
        layout: asJson(validatedPageLayouts.get(page.route)),
        schemaVersion: CURRENT_SCHEMA_VERSION,
      }));

    for (const page of publishedPages) {
      await prisma.storePage.update({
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

    // Record a snapshot for rollback.
    const now = new Date();
    await prisma.designVersion.create({
      data: {
        storeConfigurationId: storeConfig.id,
        name: `Published ${now.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })} · ${now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        })}`,
        globalTemplate: asJson(storeConfig.draftGlobalTemplate),
        navigation: asJson(storeConfig.draftNavigation),
        pages: publishedPages,
        schemaVersion: CURRENT_SCHEMA_VERSION,
      },
    });

    // The live storefront changed: purge any cached rendering of the store.
    // The storefront is served both at /[slug] and (via the proxy) subdomains,
    // both of which resolve to the /[store] route group that revalidatePath
    // covers. Draft-only changes never need this — previews always read fresh.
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

    await prisma.storeConfiguration.update({
      where: { id: storeConfig.id },
      data: {
        globalTemplate: asJson(restoredGlobalTemplate),
        navigation: asJson(restoredNav),
        schemaVersion: CURRENT_SCHEMA_VERSION,
      },
    });

    // Restore each page's live layout from the snapshot.
    const pages = (version.pages as Array<{
      route: string;
      name: string;
      layout: unknown;
      schemaVersion?: number;
    }>) || [];

    for (const page of pages) {
      const restoredLayout = migrateLayout(
        page.layout,
        page.schemaVersion ?? version.schemaVersion,
      );
      await prisma.storePage.upsert({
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

    // The live storefront changed: purge any cached rendering of the store.
    // Rollback writes straight to the live columns, so the same invalidation
    // as publish is required for the change to be visible.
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
      templateId: storeConfig.templateId,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
  } catch (error) {
    console.error("[getStoreDesignAction] Failed to fetch store design:", error);
    return { theme: null, layout: null, navigation: null };
  }
}