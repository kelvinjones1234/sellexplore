import { requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import Templatebuilder from "@/src/builder/Templatebuilder";
// 1. Import your database fetch action (adjust path if necessary)
import { getStoreDesignAction } from "@/src/actions/template.actions";
import { getCachedStoreData } from "@/src/lib/data-fetchers";
import { buildCatalogFromStore } from "@/src/templates/default-template/shared/catalog";
import type { StoreCatalogData } from "@/src/actions/storeCatalog.actions";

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

  // 3. Resolve the clicked template from the database so the builder renders
  // the right theme (slug = registry key) and shows its real name.
  const template = await prisma.template.findUnique({
    where: { id: templateId },
    select: { slug: true, name: true },
  });

  const activeTemplate = template?.slug || "default-template";
  const templateName = template?.name || "Template";

  // 4. Fetch the existing layout from the database using the REAL storeId
  const [initialData, storeWithCatalog] = await Promise.all([
    getStoreDesignAction(storeId, "/"),
    getCachedStoreData(storeId),
  ]);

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
