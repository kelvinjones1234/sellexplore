// src/lib/checkout/resolve-store-checkout-theme.ts
//
// Server-side resolver mapping a storefront slug's active published/preview
// StoreTheme to solid `--co-*` CSS variables via `buildCheckoutThemeTokens()`.

import {
  getCachedStoreShellBySlug,
  resolveStorefrontDesign,
} from "@/src/lib/data-fetchers";
import { migrateGlobalTemplate } from "@/src/lib/schema-version";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
} from "@/src/templates/registry";
import {
  buildCheckoutThemeTokens,
  type CheckoutThemeTokens,
} from "@/src/lib/checkout/theme-tokens";
import {
  extractStorefrontSurfaceCopy,
  type StorefrontSurfaceCopy,
} from "@/src/templates/storefront-surface-settings";

interface GlobalTemplateAppearance {
  primaryColor?: string;
  secondaryColor?: string;
  borderRadius?: string;
  [key: string]: unknown;
}

export interface ResolvedStoreCheckoutTheme {
  store: {
    id: string;
    slug: string;
    name: string;
    logo: string | null;
    primaryColor: string;
    accentColor: string;
    borderRadius: string;
  };
  themeTokens: CheckoutThemeTokens;
  surfaceCopy: StorefrontSurfaceCopy;
}

/**
 * Resolves the store's public metadata and unified `--co-*` checkout CSS
 * tokens from the active StoreTheme. Returns `null` when
 * the store does not exist or is suspended.
 */
export async function resolveStoreCheckoutTheme(
  storeSlug: string,
  previewOptions: {
    previewParam?: string | string[];
    previewThemeIdParam?: string | string[] | null;
  } = {},
): Promise<ResolvedStoreCheckoutTheme | null> {
  const storeShell = await getCachedStoreShellBySlug(storeSlug);
  if (!storeShell || storeShell.suspendedAt) {
    return null;
  }

  const designResult = await resolveStorefrontDesign(storeShell.id, previewOptions);
  const { design } = designResult;

  const globalTemplate = migrateGlobalTemplate(
    design.globalTemplate ?? {},
    design.schemaVersion,
  ) as GlobalTemplateAppearance;

  const activeTemplateId = design.templateId || DEFAULT_TEMPLATE_ID;

  const manifest = getTemplateManifest(activeTemplateId);
  const primaryColor =
    globalTemplate.primaryColor || manifest.brandDefaults.primaryColor;
  const accentColor =
    globalTemplate.secondaryColor || manifest.brandDefaults.secondaryColor;
  const borderRadius =
    globalTemplate.borderRadius || manifest.brandDefaults.borderRadius || "soft";

  const themeTokens = buildCheckoutThemeTokens({
    primaryColor,
    accentColor,
    borderRadius,
  });
  const surfaceCopy = extractStorefrontSurfaceCopy(globalTemplate);

  return {
    store: {
      id: storeShell.id,
      slug: storeShell.slug,
      name: storeShell.store_name || storeShell.slug,
      logo: storeShell.logo ?? null,
      primaryColor,
      accentColor,
      borderRadius,
    },
    themeTokens,
    surfaceCopy,
  };
}
