import Link from "next/link";
import { LockIcon } from "@/src/components/icons";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import Templatebuilder from "@/src/builder/template-builder";
import { getStoreDesignAction } from "@/src/actions/template.actions";
import {
  getCachedPlatformTemplates,
  getStoreForBuilder,
} from "@/src/lib/data-fetchers";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import { portLayoutToTargetTheme } from "@/src/lib/ast-portability";
import {
  canStoreUseTemplate,
  doesStoreHaveProTemplateAccess,
} from "@/src/lib/template-access";
import {
  mergeTemplateManifest,
  toBuilderTemplateOption,
} from "@/src/lib/templates/resolve-template";
import {
  DEFAULT_TEMPLATE_ID,
  isRegisteredTemplate,
} from "@/src/templates/manifests";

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

  const [activeDbTemplates, rawInitialData, storeHasProAccess] =
    await Promise.all([
      getCachedPlatformTemplates(),
      getStoreDesignAction(storeId, "/"),
      doesStoreHaveProTemplateAccess(storeId),
    ]);

  const template = activeDbTemplates.find(
    (t) => t.id === templateId || t.slug === templateId,
  );

  if (
    !template ||
    !isRegisteredTemplate(template.baseTemplateSlug || DEFAULT_TEMPLATE_ID)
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

  const access = await canStoreUseTemplate(storeId, template.slug);
  if (!access.allowed && access.requiresUpgrade) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center p-6 sm:p-8 text-center">
        <div className="dash-card max-w-md w-full p-6 sm:p-7 space-y-4">
          <div className="w-11 h-11 rounded-full bg-[var(--dash-ink)] text-white flex items-center justify-center mx-auto">
            <LockIcon className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <p className="dash-overline">Pro Theme</p>
            <h1 className="dash-section-title text-[17px]">
              Upgrade to unlock {template.name}
            </h1>
            <p className="dash-body-sm text-[var(--dash-ink-secondary)]">
              &ldquo;{template.name}&rdquo; is a Pro storefront theme. Upgrade
              your store to an active Grow or Pro plan to customize and publish
              it.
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

  const activeTemplate = template.slug || DEFAULT_TEMPLATE_ID;
  const baseTemplateSlug = template.baseTemplateSlug || DEFAULT_TEMPLATE_ID;
  const templateName = template.name || "Template";
  const targetManifest = mergeTemplateManifest(template);

  const availableTemplates = activeDbTemplates
    .filter((t) => isRegisteredTemplate(t.baseTemplateSlug || DEFAULT_TEMPLATE_ID))
    .map((t) => toBuilderTemplateOption(t, Boolean(t.isPro && !storeHasProAccess)));

  const availableTemplateSlugs = availableTemplates.map((t) => t.slug);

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
    const { portedLayout, portedBrand } = portLayoutToTargetTheme({
      currentLayout: (rawInitialData.layout ?? {}) as Record<string, unknown>,
      currentBrand: (rawInitialData.theme ?? {}) as Record<string, unknown>,
      targetTemplate: targetManifest,
      adoptTargetBrand: true,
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
        canvasTemplateId={baseTemplateSlug}
        templateName={templateName}
        availableTemplateSlugs={
          availableTemplateSlugs.length > 0 ? availableTemplateSlugs : undefined
        }
        availableTemplates={
          availableTemplates.length > 0 ? availableTemplates : undefined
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
