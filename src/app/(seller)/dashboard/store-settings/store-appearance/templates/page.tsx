import { getActiveTemplatesAction } from "@/src/actions/templates.actions";
import { listStoreThemesAction } from "@/src/actions/theme-library.actions";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import TemplateGallery from "./components/template-gallery";

export default async function TemplatesPage() {
  await requireSessionOrRedirect({ role: "SELLER" });

  const [response, libraryResponse] = await Promise.all([
    getActiveTemplatesAction(),
    listStoreThemesAction(),
  ]);

  const templates = response.success ? response.data : [];
  const initialError = response.success
    ? null
    : response.error || "Failed to load templates.";

  const library = libraryResponse.success ? libraryResponse.data : null;

  return (
    <TemplateGallery
      initialTemplates={templates}
      initialError={initialError}
      activeTemplateKey={library?.publishedTheme?.templateSlug ?? null}
      storeHasProAccess={library?.hasProAccess ?? false}
      initialDraftQuota={library?.draftQuota ?? null}
      initialPublishedTheme={library?.publishedTheme ?? null}
      initialPublishedThemeRequiresUpgrade={
        library?.publishedThemeRequiresUpgrade ?? false
      }
      initialDraftThemes={library?.draftThemes ?? []}
      storeSlug={library?.storeSlug ?? ""}
    />
  );
}
