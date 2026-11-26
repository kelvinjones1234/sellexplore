import Link from "next/link";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import Templatebuilder from "@/src/builder/Templatebuilder";
// 1. Import your database fetch action (adjust path if necessary)
import { getStoreDesignAction } from "@/src/actions/template.actions";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import type { StoreCatalogData } from "@/src/actions/storeCatalog.actions";
import { portLayoutToTargetTheme } from "@/src/lib/ast-portability";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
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
      <div className="p-10 text-red-500 font-bold">
        Error: Missing templateId in URL.
      </div>
    );
  }

  // 2. Resolve the ACTUAL store belonging to the logged-in user.
  // The templateId in the URL is just the blueprint/template being edited —
  // it is NOT the storeId, and must never be passed to getStoreDesignAction directly.
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const userStore = session.user.storeId
    ? await prisma.store.findFirst({
        where: { id: session.user.storeId, ownerId: session.user.id },
      })
    : await prisma.store.findFirst({
        where: { ownerId: session.user.id },
      });

  if (!userStore) {
    return (
      <div className="p-10 text-red-500 font-bold">
        Error: You must create a store before editing a template.
      </div>
    );
  }

  const storeId = userStore.id;

  // 3. Resolve the clicked template from the database + verify it is active and registered.
  const [template, activeDbTemplates] = await Promise.all([
    prisma.template.findFirst({
      where: { OR: [{ id: templateId }, { slug: templateId }] },
      select: { slug: true, name: true, isActive: true },
    }),
    prisma.template.findMany({
      where: { isActive: true },
      select: { slug: true },
    }),
  ]);

  if (
    !template ||
    !template.isActive ||
    !isRegisteredTemplate(template.slug)
  ) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-lg font-semibold text-[var(--dash-ink)]">
            Template unavailable
          </h1>
          <p className="text-sm text-[var(--dash-ink-secondary)]">
            This template is either inactive or no longer supported. Choose an active template from the gallery to continue editing.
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

  const activeTemplate = template.slug || DEFAULT_TEMPLATE_ID;
  const templateName = template.name || "Template";
  const availableTemplateSlugs = activeDbTemplates
    .map((t) => t.slug)
    .filter((slug) => isRegisteredTemplate(slug));

  // 4. Fetch the existing layout from the database using the REAL storeId
  const [rawInitialData, storeWithCatalog] = await Promise.all([
    getStoreDesignAction(storeId, "/"),
    getCachedStoreData(storeId),
  ]);

  // If the seller opened a different registered template from the gallery,
  // auto-port their existing home layout & brand onto the target template manifest.
  let initialData = rawInitialData;
  if (
    rawInitialData &&
    "templateId" in rawInitialData &&
    rawInitialData.templateId &&
    rawInitialData.templateId !== activeTemplate
  ) {
    const targetManifest = getTemplateManifest(activeTemplate);
    const { portedLayout, portedBrand } = portLayoutToTargetTheme({
      currentLayout: (rawInitialData.layout ?? {}) as Record<string, unknown>,
      currentBrand: (rawInitialData.theme ?? {}) as Record<string, unknown>,
      targetTemplate: targetManifest,
    });
    initialData = {
      ...rawInitialData,
      layout: portedLayout,
      theme: portedBrand,
    };
  }

  const initialCatalog: StoreCatalogData | null = storeWithCatalog
    ? buildCatalogFromStore(
        storeWithCatalog as unknown as Parameters<typeof buildCatalogFromStore>[0],
      )
    : null;

  const rawSocial =
    userStore.socialLinks &&
    typeof userStore.socialLinks === "object" &&
    !Array.isArray(userStore.socialLinks)
      ? (userStore.socialLinks as Record<string, string>)
      : {};

  return (
    <main className="h-full w-full">
      {/* 5. Pass initialData to satisfy TypeScript and hydrate Zustand */}
      <Templatebuilder
        storeId={storeId}
        templateId={activeTemplate}
        templateName={templateName}
        availableTemplateSlugs={
          availableTemplateSlugs.length > 0 ? availableTemplateSlugs : undefined
        }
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
        previewProductSlug={storeWithCatalog?.products?.[0]?.slug ?? undefined}
        initialData={initialData}
      />
    </main>
  );
}
