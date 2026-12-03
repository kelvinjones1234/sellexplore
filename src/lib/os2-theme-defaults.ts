import type { OS2EditorPageState } from "@/src/builder/os2/os2-store-bridge";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
} from "@/src/templates/os2.types";
import type {
  StandardPageKey,
  TemplateManifestV2,
} from "@/src/templates/template.types";

export const DEFAULT_THEME_NAVIGATION = [
  { label: "Home", href: "/" },
  { label: "Categories", href: "/categories" },
  { label: "About", href: "/about" },
] as const;

export const STANDARD_OS2_PAGES: {
  pageKey: StandardPageKey;
  route: string;
  title: string;
}[] = [
  { pageKey: "home", route: "/", title: "Home" },
  { pageKey: "about", route: "/about", title: "About Us" },
  { pageKey: "categories-index", route: "/categories", title: "Categories" },
  {
    pageKey: "category-detail",
    route: "/categories/[slug]",
    title: "Category Detail",
  },
  { pageKey: "product-detail", route: "/product/[id]", title: "Product Detail" },
];

export interface FactoryOS2ThemeDefaults {
  settingsData: Record<string, unknown>;
  navigation: { label: string; href: string }[];
  headerGroup: OS2SectionGroupJson;
  footerGroup: OS2SectionGroupJson;
  pages: OS2EditorPageState[];
}

/**
 * Builds deep-cloned factory-default theme settings, header/footer groups,
 * standard page templates, and reset custom-page containers from a v2 manifest.
 */
export function buildFactoryOS2ThemeDefaults(
  manifest: TemplateManifestV2,
  existingCustomPages: {
    pageKey: string;
    route: string;
    title: string;
    isPublished: boolean;
  }[] = [],
): FactoryOS2ThemeDefaults {
  const settingsData: Record<string, unknown> = {};
  for (const group of manifest.settingsSchema) {
    for (const field of group.settings) {
      if (field.default !== undefined) {
        settingsData[field.id] = structuredClone(field.default);
      }
    }
  }
  Object.assign(settingsData, structuredClone(manifest.brandDefaults));

  const navigation = DEFAULT_THEME_NAVIGATION.map((item) => ({ ...item }));
  const headerGroup = structuredClone(manifest.defaultHeaderGroup);
  const footerGroup = structuredClone(manifest.defaultFooterGroup);

  const pages: OS2EditorPageState[] = STANDARD_OS2_PAGES.map((std) => ({
    pageKey: std.pageKey,
    route: std.route,
    title: std.title,
    isCustom: false,
    isPublished: true,
    templateJson: structuredClone(manifest.defaultPageTemplates[std.pageKey]),
  }));

  for (const custom of existingCustomPages) {
    pages.push({
      pageKey: custom.pageKey,
      route: custom.route,
      title: custom.title,
      isCustom: true,
      isPublished: custom.isPublished,
      templateJson: structuredClone(manifest.defaultCustomPageTemplate),
    });
  }

  return {
    settingsData,
    navigation,
    headerGroup,
    footerGroup,
    pages,
  };
}

/**
 * Builds a deep-cloned factory-default template container for a single OS 2.0
 * standard or custom page without resetting other pages or theme settings.
 */
export function buildFactoryOS2PageTemplate(
  manifest: TemplateManifestV2,
  pageKey: string,
): OS2PageTemplateJson {
  if (pageKey in manifest.defaultPageTemplates) {
    return structuredClone(
      manifest.defaultPageTemplates[pageKey as StandardPageKey],
    );
  }
  return structuredClone(manifest.defaultCustomPageTemplate);
}
