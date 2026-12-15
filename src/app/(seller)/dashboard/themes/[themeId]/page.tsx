import Link from "next/link";
import OS2ThemeEditor from "@/src/builder/os2/os2-theme-editor";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { getStoreForBuilder } from "@/src/lib/data-fetchers";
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

function ThemeUnavailableState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center p-6 sm:p-8 text-center">
      <div className="dash-card max-w-md w-full p-6 sm:p-7 space-y-4">
        <div className="space-y-1.5">
          <h1 className="dash-section-title text-[17px] text-[var(--dash-ink)]">
            {title}
          </h1>
          <p className="dash-body-sm text-[var(--dash-ink-secondary)]">
            {description}
          </p>
        </div>
        <div className="pt-1">
          <Link
            href="/dashboard/store-settings/store-appearance/templates"
            className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center"
          >
            Back to themes
          </Link>
        </div>
      </div>
    </div>
  );
}

export default async function StoreThemeEditorPage({
  params,
}: {
  params: Promise<{ themeId: string }>;
}) {
  const { themeId } = await params;
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  const userStore = await getStoreForBuilder(
    session.user.id,
    session.user.storeId,
  );

  if (!userStore) {
    return (
      <ThemeUnavailableState
        title="Store required"
        description="You must create a store before customizing a storefront theme."
      />
    );
  }

  const theme = await prisma.storeTheme.findFirst({
    where: { id: themeId, storeId: userStore.id },
    include: { pages: true },
  });

  if (!theme) {
    return (
      <ThemeUnavailableState
        title="Theme not found"
        description="This theme could not be found in your Store Theme Library."
      />
    );
  }

  if (!isRegisteredTemplate(theme.templateSlug)) {
    return (
      <ThemeUnavailableState
        title="Theme bundle unavailable"
        description="The code bundle for this theme is no longer registered. Select another theme from your library."
      />
    );
  }

  const access = await canStoreInstallOrEditTemplate(
    userStore.id,
    theme.templateSlug,
  );
  if (!access.allowed) {
    return (
      <ThemeUnavailableState
        title="Theme unavailable"
        description={
          access.reason ||
          "This theme is currently unavailable for editing."
        }
      />
    );
  }

  const manifest = getTemplateManifest(theme.templateSlug);
  if (!isOS2Manifest(manifest)) {
    return (
      <ThemeUnavailableState
        title="Theme format unsupported"
        description="This theme does not expose an OS 2.0 schema bundle. Choose an active theme from your library."
      />
    );
  }

  const [hasProAccess, dbTemplate] = await Promise.all([
    doesStoreHaveProTemplateAccess(userStore.id),
    prisma.template.findUnique({
      where: { slug: theme.templateSlug },
      select: { isPro: true },
    }),
  ]);

  const isProTemplate = dbTemplate?.isPro ?? manifest.accessTier === "pro";

  const editorProps = buildOS2EditorProps({
    theme,
    manifest,
    userStore,
    isProTemplate,
    hasProAccess,
  });

  return <OS2ThemeEditor {...editorProps} />;
}
