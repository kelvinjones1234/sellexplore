import type { OS2ThemeEditorProps } from "@/src/builder/os2/os2-theme-editor";
import type {
  OS2EditorPageState,
  OS2NavItem,
} from "@/src/builder/os2/use-os2-editor-store";
import type { getStoreForBuilder } from "@/src/lib/data-fetchers";
import {
  adaptLegacyV1FooterGroupToOS2,
  adaptLegacyV1PageToOS2,
  isValidOS2Container,
} from "@/src/lib/os2-legacy-adapter";
import { migrateGlobalTemplate, migrateNavigation } from "@/src/lib/schema-version";
import { buildCatalogFromStore } from "@/src/storefront-core/catalog";
import type { OS2SectionGroupJson } from "@/src/templates/os2.types";
import type {
  StandardPageKey,
  StorefrontStoreData,
  TemplateManifestV2,
} from "@/src/templates/template.types";

const STANDARD_PAGES: {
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

export type BuilderStoreRecord = NonNullable<
  Awaited<ReturnType<typeof getStoreForBuilder>>
>;

export interface LoadedStoreThemeRecord {
  id: string;
  name: string;
  status: "PUBLISHED" | "DRAFT" | "ARCHIVED";
  templateSlug: string;
  schemaVersion: number;
  settingsData: unknown;
  navigation: unknown;
  headerGroup: unknown;
  footerGroup: unknown;
  pages: {
    pageKey: string;
    route: string;
    title: string;
    isCustom: boolean;
    isPublished: boolean;
    templateJson: unknown;
  }[];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Hydrates normalized props for `<OS2ThemeEditor>` from a loaded `StoreTheme`
 * record, its OS 2.0 manifest, and the seller's store/catalog payload.
 */
export function buildOS2EditorProps({
  theme,
  manifest,
  userStore,
  isProTemplate,
  hasProAccess,
}: {
  theme: LoadedStoreThemeRecord;
  manifest: TemplateManifestV2;
  userStore: BuilderStoreRecord;
  isProTemplate: boolean;
  hasProAccess: boolean;
}): OS2ThemeEditorProps {
  const initialSettingsData: Record<string, unknown> = {
    ...manifest.brandDefaults,
    ...asRecord(migrateGlobalTemplate(theme.settingsData, theme.schemaVersion)),
  };

  const migratedNav = migrateNavigation(
    Array.isArray(theme.navigation)
      ? (theme.navigation as { label: string; href: string }[])
      : [],
    theme.schemaVersion,
  );

  const initialNavigation: OS2NavItem[] =
    migratedNav.length > 0
      ? migratedNav
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const savedPagesByKey = new Map(theme.pages.map((p) => [p.pageKey, p]));
  const homePage =
    savedPagesByKey.get("home") ?? theme.pages.find((p) => p.route === "/");

  const initialHeaderGroup: OS2SectionGroupJson = isValidOS2Container(
    theme.headerGroup,
    manifest,
  )
    ? (theme.headerGroup as OS2SectionGroupJson)
    : manifest.defaultHeaderGroup;

  const initialFooterGroup = adaptLegacyV1FooterGroupToOS2(
    theme.footerGroup,
    homePage?.templateJson,
    manifest,
  );

  const standardPages: OS2EditorPageState[] = STANDARD_PAGES.map((std) => {
    const saved =
      savedPagesByKey.get(std.pageKey) ??
      theme.pages.find((p) => p.route === std.route);
    return {
      pageKey: std.pageKey,
      route: std.route,
      title: saved?.title || std.title,
      isCustom: false,
      isPublished: saved?.isPublished ?? true,
      templateJson: adaptLegacyV1PageToOS2(
        saved?.templateJson,
        std.pageKey,
        manifest,
      ),
    };
  });

  const customPages: OS2EditorPageState[] = theme.pages
    .filter((p) => p.isCustom)
    .map((p) => ({
      pageKey: p.pageKey,
      route: p.route,
      title: p.title,
      isCustom: true,
      isPublished: p.isPublished,
      templateJson: adaptLegacyV1PageToOS2(
        p.templateJson,
        p.pageKey,
        manifest,
      ),
    }));

  const storeData: StorefrontStoreData = {
    id: userStore.id,
    slug: userStore.slug,
    store_name: userStore.store_name,
    description: userStore.description ?? null,
    logo: userStore.logo ?? null,
    phone: userStore.phone ?? null,
    contactEmail: userStore.contactEmail ?? null,
    address: userStore.address ?? null,
    socialLinks: userStore.socialLinks ?? null,
    maintenanceMode: false,
  };

  const catalog = buildCatalogFromStore(
    userStore as unknown as Parameters<typeof buildCatalogFromStore>[0],
  );

  return {
    storeThemeId: theme.id,
    themeName: theme.name,
    themeStatus: theme.status,
    templateSlug: theme.templateSlug,
    isProTemplate,
    hasProAccess,
    storeSlug: userStore.slug,
    storeData,
    catalog,
    initialSettingsData,
    initialNavigation,
    initialHeaderGroup,
    initialFooterGroup,
    initialPages: [...standardPages, ...customPages],
  };
}
