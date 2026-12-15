import type { PublicStoreDesign } from "@/src/lib/data-fetchers";
import {
  resolveOS2PageTemplate,
  resolveOS2SectionGroup,
} from "@/src/lib/os2-theme-defaults";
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
  design: PublicStoreDesign,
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

  const rawNavSource = design.navigation ?? [];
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

  const headerGroup = resolveOS2SectionGroup(
    design.headerGroup,
    manifest.defaultHeaderGroup,
    manifest,
  );
  const footerGroup = resolveOS2SectionGroup(
    design.footerGroup,
    manifest.defaultFooterGroup,
    manifest,
  );

  const matchedPage = design.pages.find(
    (p) => p.pageKey === pageKey || p.route === route,
  );
  const pageTemplate = resolveOS2PageTemplate(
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
