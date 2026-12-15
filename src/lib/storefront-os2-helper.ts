import {
  isLiveDraftDesign,
  type LiveDraftDesign,
  type PublicStoreDesign,
} from "@/src/lib/data-fetchers";
import {
  adaptLegacyV1FooterGroupToOS2,
  adaptLegacyV1HeaderGroupToOS2,
  adaptLegacyV1PageToOS2,
} from "@/src/lib/os2-legacy-adapter";
import { pickDraftOrLive } from "@/src/lib/preview";
import { migrateGlobalTemplate, migrateNavigation } from "@/src/lib/schema-version";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
} from "@/src/templates/os2.types";
import type {
  StandardPageKey,
  TemplateManifestV2,
} from "@/src/templates/template.types";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function pickPageLayout(
  page:
    | { layout: unknown; draftLayout?: unknown }
    | undefined,
  preferDraft: boolean,
): unknown {
  if (!page) return undefined;
  if (preferDraft && "draftLayout" in page) {
    return pickDraftOrLive(page.draftLayout, page.layout);
  }
  return page.layout;
}

export function extractOS2ThemeProps(
  design: PublicStoreDesign | LiveDraftDesign,
  manifest: TemplateManifestV2,
  pageKey: StandardPageKey | string,
  route: string,
): {
  settingsData: Record<string, unknown>;
  navigation: { label: string; href: string }[];
  headerGroup: OS2SectionGroupJson;
  footerGroup: OS2SectionGroupJson;
  pageTemplate: OS2PageTemplateJson;
} {
  const isLegacyDraft = isLiveDraftDesign(design);

  const rawGlobal = isLegacyDraft
    ? pickDraftOrLive(design.draftGlobalTemplate, design.globalTemplate ?? {})
    : (design.globalTemplate ?? {});

  const settingsData = asRecord(
    migrateGlobalTemplate(rawGlobal, design.schemaVersion),
  );

  const rawNavSource = isLegacyDraft
    ? pickDraftOrLive(design.draftNavigation, design.navigation ?? [])
    : (design.navigation ?? []);

  const rawNav = migrateNavigation(
    Array.isArray(rawNavSource)
      ? (rawNavSource as { label: string; href: string }[])
      : [],
    design.schemaVersion,
  );

  const navigation =
    rawNav.length > 0
      ? rawNav
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const homePage = design.pages.find(
    (p) => p.pageKey === "home" || p.route === "/",
  );
  const homeLayout = pickPageLayout(homePage, isLegacyDraft);

  const headerGroup = adaptLegacyV1HeaderGroupToOS2(
    design.headerGroup,
    homeLayout,
    manifest,
  );
  const footerGroup = adaptLegacyV1FooterGroupToOS2(
    design.footerGroup,
    homeLayout,
    manifest,
  );

  const matchedPage = design.pages.find(
    (p) => p.pageKey === pageKey || p.route === route,
  );
  const matchedLayout = pickPageLayout(matchedPage, isLegacyDraft);
  const pageTemplate = adaptLegacyV1PageToOS2(matchedLayout, pageKey, manifest);

  return {
    settingsData,
    navigation,
    headerGroup,
    footerGroup,
    pageTemplate,
  };
}
