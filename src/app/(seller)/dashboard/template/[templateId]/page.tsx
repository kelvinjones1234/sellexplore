import Link from "next/link";
import { LockIcon } from "@/src/components/icons";
import { installThemeAction } from "@/src/actions/theme-library.actions";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import Templatebuilder from "@/src/builder/template-builder";
import OS2ThemeEditor from "@/src/builder/os2/os2-theme-editor";
import { getStoreDesignAction } from "@/src/actions/template.actions";
import {
  getCachedPlatformTemplates,
  getStoreForBuilder,
} from "@/src/lib/data-fetchers";
import { prisma } from "@/src/lib/prisma";
import { buildOS2EditorProps } from "@/src/lib/seller/load-os2-editor-props";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import { portLayoutToTargetTheme } from "@/src/lib/ast-portability";
import {
  canStoreInstallOrEditTemplate,
  canStoreUseTemplate,
  doesStoreHaveProTemplateAccess,
} from "@/src/lib/template-access";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";
import { isOS2Manifest } from "@/src/templates/template.types";

export default async function TemplatePage({
  params,
}: {
  params: Promise<{ templateId: string }> | { templateId: string };
}) {
  const resolvedParams = await params;
  const templateId = resolvedParams.templateId;

  if (!templateId) {
    return (
      <div className="p-10 text-red-500 font-medium">
        Error: Missing templateId in URL.
      </div>
    );
  }

  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const userStore = await getStoreForBuilder(
    session.user.id,
    session.user.storeId,
  );

  if (!userStore) {
    return (
      <div className="p-10 text-red-500 font-medium">
        Error: You must create a store before editing a template.
      </div>
    );
  }

  const storeId = userStore.id;

  const [
    activeDbTemplates,
    rawInitialData,
    storeHasProAccess,
    existingByThemeId,
  ] = await Promise.all([
    getCachedPlatformTemplates(),
    getStoreDesignAction(storeId, "/"),
    doesStoreHaveProTemplateAccess(storeId),
    prisma.storeTheme.findFirst({
      where: { id: templateId, storeId },
      include: { pages: true },
    }),
  ]);

  const template = existingByThemeId
    ? activeDbTemplates.find((t) => t.slug === existingByThemeId.templateSlug)
    : activeDbTemplates.find(
        (t) => t.id === templateId || t.slug === templateId,
      );

  const resolvedSlug = existingByThemeId?.templateSlug ?? template?.slug;

  if (
    !resolvedSlug ||
    !isRegisteredTemplate(resolvedSlug) ||
    (!existingByThemeId && !template)
  ) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-lg font-semibold text-[var(--dash-ink)]">
            Template unavailable
          </h1>
          <p className="text-sm text-[var(--dash-ink-secondary)]">
            This template is either inactive or no longer supported. Choose an
            active template from the gallery to continue editing.
          </p>
          <Link
            href="/dashboard/store-settings/store-appearance/templates"
            className="inline-flex items-center justify-center h-9 px-4 rounded-full text-sm font-medium bg-[var(--dash-brand)] text-white hover:opacity-90 transition-opacity"
          >
            Back to templates
          </Link>
        </div>
      </div>
    );
  }

  const resolvedManifest = getTemplateManifest(resolvedSlug);
  if (isOS2Manifest(resolvedManifest)) {
    const editAccess = await canStoreInstallOrEditTemplate(
      storeId,
      resolvedSlug,
    );
    if (!editAccess.allowed) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-3">
            <h1 className="text-lg font-semibold text-[var(--dash-ink)]">
              Template unavailable
            </h1>
            <p className="text-sm text-[var(--dash-ink-secondary)]">
              {editAccess.reason ||
                "This template is currently unavailable for editing."}
            </p>
            <Link
              href="/dashboard/store-settings/store-appearance/templates"
              className="inline-flex items-center justify-center h-9 px-4 rounded-full text-sm font-medium bg-[var(--dash-brand)] text-white hover:opacity-90 transition-opacity"
            >
              Back to themes
            </Link>
          </div>
        </div>
      );
    }

    let themeRecord = existingByThemeId;
    if (!themeRecord) {
      themeRecord = await prisma.storeTheme.findFirst({
        where: {
          storeId,
          templateSlug: resolvedSlug,
          status: { in: ["PUBLISHED", "DRAFT"] },
        },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        include: { pages: true },
      });
    }

    if (!themeRecord) {
      const installed = await installThemeAction(resolvedSlug);
      if (!installed.success) {
        return (
          <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
            <div className="max-w-md space-y-3">
              <h1 className="text-lg font-semibold text-[var(--dash-ink)]">
                Unable to open theme editor
              </h1>
              <p className="text-sm text-[var(--dash-ink-secondary)]">
                {installed.message ||
                  "We could not prepare this OS 2.0 theme in your Theme Library."}
              </p>
              <Link
                href="/dashboard/store-settings/store-appearance/templates"
                className="inline-flex items-center justify-center h-9 px-4 rounded-full text-sm font-medium bg-[var(--dash-brand)] text-white hover:opacity-90 transition-opacity"
              >
                Back to themes
              </Link>
            </div>
          </div>
        );
      }

      themeRecord = await prisma.storeTheme.findFirst({
        where: { id: installed.data.id, storeId },
        include: { pages: true },
      });
    }

    if (!themeRecord) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-3">
            <h1 className="text-lg font-semibold text-[var(--dash-ink)]">
              Unable to open theme editor
            </h1>
            <p className="text-sm text-[var(--dash-ink-secondary)]">
              We could not load this theme record from your Store Theme Library.
            </p>
            <Link
              href="/dashboard/store-settings/store-appearance/templates"
              className="inline-flex items-center justify-center h-9 px-4 rounded-full text-sm font-medium bg-[var(--dash-brand)] text-white hover:opacity-90 transition-opacity"
            >
              Back to themes
            </Link>
          </div>
        </div>
      );
    }

    const dbTemplate =
      template ??
      (await prisma.template.findUnique({
        where: { slug: resolvedSlug },
        select: { isPro: true },
      }));

    const isProTemplate =
      dbTemplate?.isPro ?? resolvedManifest.accessTier === "pro";

    const editorProps = buildOS2EditorProps({
      theme: themeRecord,
      manifest: resolvedManifest,
      userStore,
      isProTemplate,
      hasProAccess: storeHasProAccess,
    });

    return <OS2ThemeEditor {...editorProps} />;
  }

  const v1TemplateName = template?.name ?? resolvedManifest.name;
  const v1Access = await canStoreUseTemplate(storeId, resolvedSlug);
  if (!v1Access.allowed && v1Access.requiresUpgrade) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center p-6 sm:p-8 text-center">
        <div className="dash-card max-w-md w-full p-6 sm:p-7 space-y-4">
          <div className="w-11 h-11 rounded-full bg-[var(--dash-ink)] text-white flex items-center justify-center mx-auto">
            <LockIcon className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <p className="dash-overline">Pro Theme</p>
            <h1 className="dash-section-title text-[17px]">
              Upgrade to unlock {v1TemplateName}
            </h1>
            <p className="dash-body-sm text-[var(--dash-ink-secondary)]">
              &ldquo;{v1TemplateName}&rdquo; is a Pro storefront template.
              Upgrade your store to an active Grow or Pro plan to customize and
              publish it.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <Link
              href="/dashboard/subscription"
              className="dash-btn-primary shadow-none w-full sm:w-auto h-9 px-4 inline-flex items-center justify-center"
            >
              View Plans &amp; Upgrade
            </Link>
            <Link
              href="/dashboard/store-settings/store-appearance/templates"
              className="dash-btn-secondary shadow-none w-full sm:w-auto h-9 px-4 inline-flex items-center justify-center"
            >
              Back to templates
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeTemplate = resolvedSlug || DEFAULT_TEMPLATE_ID;
  const templateName = v1TemplateName || "Template";
  const targetManifest = getTemplateManifest(activeTemplate);

  const registeredTemplates = activeDbTemplates.filter(
    (t) =>
      isRegisteredTemplate(t.slug) &&
      !isOS2Manifest(getTemplateManifest(t.slug)),
  );
  const availableTemplateSlugs = registeredTemplates.map((t) => t.slug);
  const lockedTemplateSlugs = registeredTemplates
    .filter((t) => t.isPro && !storeHasProAccess)
    .map((t) => t.slug);

  const hasExistingTheme = Boolean(
    rawInitialData?.theme &&
      typeof rawInitialData.theme === "object" &&
      !Array.isArray(rawInitialData.theme) &&
      Object.keys(rawInitialData.theme as Record<string, unknown>).length > 0,
  );

  let initialData: {
    theme: unknown;
    layout: unknown;
    navigation?: unknown;
  } = {
    theme: rawInitialData?.theme ?? null,
    layout: rawInitialData?.layout ?? null,
    navigation: rawInitialData?.navigation ?? null,
  };

  if (!hasExistingTheme) {
    const existingLayout =
      rawInitialData?.layout &&
      typeof rawInitialData.layout === "object" &&
      !Array.isArray(rawInitialData.layout)
        ? (rawInitialData.layout as Record<string, unknown>)
        : {};
    initialData = {
      navigation: rawInitialData?.navigation ?? null,
      theme: { ...targetManifest.brandDefaults },
      layout: {
        ...existingLayout,
        pageSections: {
          ...targetManifest.defaultSections,
          ...((existingLayout.pageSections as Record<string, string[]>) ?? {}),
        },
      },
    };
  } else if (
    rawInitialData &&
    "templateId" in rawInitialData &&
    rawInitialData.templateId &&
    rawInitialData.templateId !== activeTemplate
  ) {
    // Preserve the store's active brand palette, fonts, and radius while
    // initializing the switched template's default sections cleanly.
    const { portedLayout, portedBrand } = portLayoutToTargetTheme({
      currentLayout: (rawInitialData.layout ?? {}) as Record<string, unknown>,
      currentBrand: (rawInitialData.theme ?? {}) as Record<string, unknown>,
      targetTemplate: targetManifest,
    });
    initialData = {
      navigation: rawInitialData?.navigation ?? null,
      layout: portedLayout,
      theme: portedBrand,
    };
  }

  const initialCatalog: StoreCatalogData | null = buildCatalogFromStore(
    userStore as unknown as Parameters<typeof buildCatalogFromStore>[0],
  );

  const rawSocial =
    userStore.socialLinks &&
    typeof userStore.socialLinks === "object" &&
    !Array.isArray(userStore.socialLinks)
      ? (userStore.socialLinks as Record<string, string>)
      : {};

  return (
    <main className="h-full w-full">
      <Templatebuilder
        storeId={storeId}
        templateId={activeTemplate}
        templateName={templateName}
        availableTemplateSlugs={
          availableTemplateSlugs.length > 0 ? availableTemplateSlugs : undefined
        }
        lockedTemplateSlugs={
          lockedTemplateSlugs.length > 0 ? lockedTemplateSlugs : undefined
        }
        activeBrandDefaults={targetManifest.brandDefaults}
        storeSlug={userStore.slug}
        storeInfo={{
          storeName: userStore.store_name,
          description: userStore.description ?? "",
          contactEmail: userStore.contactEmail ?? "",
          phone: userStore.phone ?? "",
          address: userStore.address ?? "",
          logo: userStore.logo ?? "",
          socialLinks: rawSocial,
        }}
        initialCatalog={initialCatalog}
        previewProductSlug={userStore.products?.[0]?.slug ?? undefined}
        initialData={initialData}
      />
    </main>
  );
}
