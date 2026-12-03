import Link from "next/link";
import { installThemeAction } from "@/src/actions/theme-library.actions";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import OS2ThemeEditor from "@/src/builder/os2/os2-theme-editor";
import {
  getCachedPlatformTemplates,
  getStoreForBuilder,
} from "@/src/lib/data-fetchers";
import { prisma } from "@/src/lib/prisma";
import { buildOS2EditorProps } from "@/src/lib/seller/load-os2-editor-props";
import {
  canStoreInstallOrEditTemplate,
  doesStoreHaveProTemplateAccess,
} from "@/src/lib/template-access";
import {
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

  const [activeDbTemplates, storeHasProAccess, existingByThemeId] =
    await Promise.all([
      getCachedPlatformTemplates(),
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
  if (!isOS2Manifest(resolvedManifest)) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-lg font-semibold text-[var(--dash-ink)]">
            Template unavailable
          </h1>
          <p className="text-sm text-[var(--dash-ink-secondary)]">
            This template does not expose an OS 2.0 schema bundle. Choose an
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
