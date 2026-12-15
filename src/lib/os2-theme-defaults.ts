import type { OS2EditorPageState } from "@/src/builder/os2/os2-store-bridge";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionInstance,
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
 * Returns true when `value` is a valid OS 2.0 `{ sections, order }` container
 * whose section types exist in `manifest.os2Sections` (when supplied).
 * Preserves intentionally empty `{ sections: {}, order: [] }` containers.
 */
export function isValidOS2Container(
  value: unknown,
  manifest?: TemplateManifestV2,
): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const rec = value as Record<string, unknown>;
  if (
    !rec.sections ||
    typeof rec.sections !== "object" ||
    Array.isArray(rec.sections) ||
    !Array.isArray(rec.order)
  ) {
    return false;
  }
  if (rec.order.length === 0) {
    return true;
  }
  if (!manifest) return true;
  const sections = rec.sections as Record<string, OS2SectionInstance | undefined>;
  return rec.order.some((id) => {
    if (typeof id !== "string") return false;
    const sec = Object.prototype.hasOwnProperty.call(sections, id)
      ? sections[id]
      : undefined;
    return Boolean(
      sec?.type &&
        Object.prototype.hasOwnProperty.call(manifest.os2Sections, sec.type),
    );
  });
}

/**
 * Returns a valid OS 2.0 section group from `rawGroup` or falls back to a
 * deep clone of `defaultGroup`.
 */
export function resolveOS2SectionGroup(
  rawGroup: unknown,
  defaultGroup: OS2SectionGroupJson,
  manifest: TemplateManifestV2,
): OS2SectionGroupJson {
  if (isValidOS2Container(rawGroup, manifest)) {
    return rawGroup as OS2SectionGroupJson;
  }
  return structuredClone(defaultGroup);
}

/**
 * Returns a valid OS 2.0 page template from `rawTemplate` or falls back to a
 * deep clone of the manifest default for `pageKey`.
 */
export function resolveOS2PageTemplate(
  rawTemplate: unknown,
  pageKey: StandardPageKey | string,
  manifest: TemplateManifestV2,
): OS2PageTemplateJson {
  if (isValidOS2Container(rawTemplate, manifest)) {
    return rawTemplate as OS2PageTemplateJson;
  }
  return buildFactoryOS2PageTemplate(manifest, pageKey);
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
