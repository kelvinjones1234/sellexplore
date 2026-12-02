import type {
  LiveDraftDesign,
  PublicStoreDesign,
} from "@/src/lib/data-fetchers";
import {
  adaptLegacyV1FooterGroupToOS2,
  adaptLegacyV1PageToOS2,
  isValidOS2Container,
} from "@/src/lib/os2-legacy-adapter";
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
  const settingsData = asRecord(
    migrateGlobalTemplate(design.globalTemplate ?? {}, design.schemaVersion),
  );

  const rawNav = migrateNavigation(
    Array.isArray(design.navigation)
      ? (design.navigation as { label: string; href: string }[])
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

  const headerGroup = isValidOS2Container(design.headerGroup, manifest)
    ? (design.headerGroup as OS2SectionGroupJson)
    : manifest.defaultHeaderGroup;
  const footerGroup = adaptLegacyV1FooterGroupToOS2(
    design.footerGroup,
    homePage?.layout,
    manifest,
  );

  const matchedPage = design.pages.find(
    (p) => p.pageKey === pageKey || p.route === route,
  );
  const pageTemplate = adaptLegacyV1PageToOS2(
    matchedPage?.layout,
    pageKey,
    manifest,
  );

  return {
    settingsData,
    navigation,
    headerGroup,
    footerGroup,
    pageTemplate,
  };
}
