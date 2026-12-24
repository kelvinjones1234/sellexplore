"use client";

import React from "react";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import {
  DEFAULT_TEMPLATE_ID,
  buildGoogleFontsHref,
  buildStorefrontThemeTokens,
  collectStorefrontFontValues,
  getTemplateManifest,
  isOS2Manifest,
} from "@/src/templates/registry";
import {
  normalizeOS2Container,
  normalizeOS2Navigation,
  normalizeOS2SectionInstance,
  normalizeOS2SettingsData,
  sanitizeStorefrontUrl,
} from "@/src/templates/os2-normalizer";
import type {
  OS2PageTemplateJson,
  OS2RouteEntity,
  OS2Scope,
  OS2SectionGroupJson,
  TemplateOS2Bundle,
} from "@/src/templates/os2.types";
import type {
  StorefrontStoreData,
  TemplateManifestV2,
} from "@/src/templates/template.types";
import {
  OS2EditorProvider,
  type OS2EditorContextValue,
} from "./editor-context";
import { SectionFrame } from "./section-frame";
import { trackStoreEvent } from "@/src/storefront-core/analytics/track";

interface SectionErrorBoundaryProps {
  sectionId: string;
  sectionLabel: string;
  isDesignMode: boolean;
  resetKey: string;
  children: React.ReactNode;
}

class SectionErrorBoundary extends React.Component<
  SectionErrorBoundaryProps,
  { hasError: boolean }
> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `[OS2ThemeRenderer] Section "${this.props.sectionId}" crashed during render:`,
      error,
      info.componentStack,
    );
  }

  componentDidUpdate(prevProps: SectionErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      // Never white-screen or expose internal section IDs to live shoppers.
      if (!this.props.isDesignMode) {
        return null;
      }
      return (
        <div
          role="alert"
          className="w-full px-4 py-5 border-y border-dashed border-[var(--brand-border-strong,#cccccc)] bg-[var(--brand-surface,#f8f9fa)] text-[var(--brand-text,#0f0e0d)] text-center"
        >
          <p className="text-xs font-semibold">
            Section &ldquo;{this.props.sectionLabel}&rdquo; could not render.
          </p>
          <p className="text-[11px] text-[var(--brand-text-secondary,#6e6a68)] mt-0.5">
            Reset its settings or remove this section in the Sections panel.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface OS2ThemeRendererProps {
  bundle: TemplateOS2Bundle;
  manifest?: TemplateManifestV2;
  templateId?: string;
  storeData: StorefrontStoreData;
  catalog?: StoreCatalogData | null;
  storeSlug: string;
  navigation: { label: string; href: string }[];
  settingsData: Record<string, unknown>;
  headerGroup: OS2SectionGroupJson;
  pageTemplate: OS2PageTemplateJson;
  footerGroup: OS2SectionGroupJson;
  routeEntity: OS2RouteEntity;
  isPreview?: boolean;
  editorContext?: OS2EditorContextValue;
}

function resolveOS2Manifest(
  templateId?: string,
  manifest?: TemplateManifestV2,
): TemplateManifestV2 {
  if (manifest && isOS2Manifest(manifest)) return manifest;
  const candidate = getTemplateManifest(templateId);
  if (isOS2Manifest(candidate)) return candidate;
  const fallback = getTemplateManifest(DEFAULT_TEMPLATE_ID);
  if (isOS2Manifest(fallback)) return fallback;
  throw new Error(
    `[OS2ThemeRenderer] Default template "${DEFAULT_TEMPLATE_ID}" is missing an OS 2.0 manifest.`,
  );
}

function normalizeStoreData(
  rawStoreData: StorefrontStoreData | null | undefined,
  storeSlug: string,
): StorefrontStoreData {
  const base =
    rawStoreData && typeof rawStoreData === "object" ? rawStoreData : {};
  const safeLogo =
    typeof base.logo === "string"
      ? sanitizeStorefrontUrl(base.logo, "") || RIFF_BRAND_ASSETS.logoOrangeSvg
      : RIFF_BRAND_ASSETS.logoOrangeSvg;
  const safeName =
    typeof base.store_name === "string" && base.store_name.trim().length > 0
      ? base.store_name.trim()
      : storeSlug || "My Store";

  return {
    ...base,
    store_name: safeName,
    logo: safeLogo,
  };
}

function computeSectionResetKey(
  sectionType: string,
  settings: Record<string, unknown>,
  blockOrder: string[],
  isDesignMode: boolean,
): string {
  try {
    return `${sectionType}:${isDesignMode ? "1" : "0"}:${blockOrder.join(",")}:${JSON.stringify(settings)}`;
  } catch {
    return `${sectionType}:${isDesignMode ? "1" : "0"}:${blockOrder.length}`;
  }
}

function OS2ThemeRendererInner({
  bundle,
  manifest,
  templateId,
  storeData,
  catalog,
  storeSlug,
  navigation,
  settingsData,
  headerGroup,
  pageTemplate,
  footerGroup,
  routeEntity,
  isPreview = false,
  editorContext,
}: OS2ThemeRendererProps) {
  const isDesignMode = Boolean(editorContext?.isDesignMode);
  const safeStoreData = normalizeStoreData(storeData, storeSlug);
  const safeNavigation = normalizeOS2Navigation(navigation);

  const trackedProductId =
    routeEntity.kind === "product" ? routeEntity.product.id : null;
  const trackedProductName =
    routeEntity.kind === "product" ? routeEntity.product.name : null;
  const trackedProductValue =
    routeEntity.kind === "product"
      ? Number(routeEntity.product.discount_price ?? routeEntity.product.price) ||
        undefined
      : undefined;
  const trackedCategoryId =
    routeEntity.kind === "category" ? routeEntity.category.id ?? null : null;

  React.useEffect(() => {
    if (isDesignMode || isPreview) return;
    if (trackedProductId) {
      trackStoreEvent("PRODUCT_VIEW", {
        productId: trackedProductId,
        pixel: {
          contentId: trackedProductId,
          contentName: trackedProductName ?? undefined,
          value: trackedProductValue,
          currency: "NGN",
        },
      });
    } else if (trackedCategoryId) {
      trackStoreEvent("CATEGORY_VIEW", { categoryId: trackedCategoryId });
    }
  }, [
    isDesignMode,
    isPreview,
    trackedProductId,
    trackedProductName,
    trackedProductValue,
    trackedCategoryId,
  ]);

  const resolvedManifest = resolveOS2Manifest(templateId ?? bundle.id, manifest);
  const mergedSettings = normalizeOS2SettingsData(settingsData, resolvedManifest);
  const { cssVars: themeVars, resolved: resolvedTokens } =
    buildStorefrontThemeTokens({
      settingsData: mergedSettings,
      brandDefaults: resolvedManifest.brandDefaults,
      storeLogo: safeStoreData.logo,
    });

  const normalizedHeader = normalizeOS2Container(headerGroup);
  const normalizedPage = normalizeOS2Container(pageTemplate);
  const normalizedFooter = normalizeOS2Container(footerGroup);

  const renderGroup = (
    scope: OS2Scope,
    group: ReturnType<typeof normalizeOS2Container>,
  ) => {
    return group.order.map((sectionId, idx) => {
      const instance = group.sections[sectionId];
      if (!instance) return null;
      if (instance.disabled && !isDesignMode) return null;

      const hasOwnSection = Object.prototype.hasOwnProperty.call(
        bundle.sections,
        instance.type,
      );
      const SectionComponent = hasOwnSection
        ? bundle.sections[instance.type]
        : undefined;
      const schema = Object.prototype.hasOwnProperty.call(
        resolvedManifest.os2Sections,
        instance.type,
      )
        ? resolvedManifest.os2Sections[instance.type]
        : undefined;
      const label = schema?.name ?? instance.type;

      if (!SectionComponent) {
        if (!isDesignMode) {
          console.warn(
            `[OS2ThemeRenderer] Skipping unknown section type "${instance.type}" (id: "${sectionId}") in template "${resolvedManifest.id}".`,
          );
          return null;
        }

        return (
          <SectionFrame
            key={sectionId}
            sectionId={sectionId}
            sectionType={instance.type}
            label={label}
            scope={scope}
            index={idx}
            totalCount={group.order.length}
            disabled={Boolean(instance.disabled)}
            removable={true}
            duplicatable={false}
            reorderable={true}
          >
            <div className="w-full px-4 py-4 border-y border-dashed border-[var(--brand-border-strong,#cccccc)] bg-[var(--brand-surface,#f8f9fa)] text-[var(--brand-text,#0f0e0d)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  Retired section &ldquo;{instance.type}&rdquo;
                </p>
                <p className="text-[11px] text-[var(--brand-text-secondary,#6e6a68)] truncate">
                  Not supported by {resolvedManifest.name}. Hidden on your live storefront — safe to remove.
                </p>
              </div>
            </div>
          </SectionFrame>
        );
      }

      const normalized = normalizeOS2SectionInstance(instance, schema);
      const removable =
        scope === "page"
          ? (schema?.limit ?? 99) > 1 || schema?.limit === undefined
          : scope === "header" || scope === "footer";
      const duplicatable = (schema?.limit ?? 99) > 1;
      const resetKey = computeSectionResetKey(
        instance.type,
        normalized.settings,
        normalized.blockOrder,
        isDesignMode,
      );

      return (
        <SectionErrorBoundary
          key={sectionId}
          sectionId={sectionId}
          sectionLabel={label}
          isDesignMode={isDesignMode}
          resetKey={resetKey}
        >
          <SectionFrame
            sectionId={sectionId}
            sectionType={instance.type}
            label={label}
            scope={scope}
            index={idx}
            totalCount={group.order.length}
            disabled={Boolean(instance.disabled)}
            removable={removable}
            duplicatable={duplicatable}
            reorderable={true}
            floatingOverlay={Boolean(schema?.floatingOverlay)}
          >
            <SectionComponent
              sectionId={sectionId}
              scope={scope}
              settings={normalized.settings}
              blocks={normalized.blocks}
              blockOrder={normalized.blockOrder}
              canvas={normalized.canvas}
              storeData={safeStoreData}
              catalog={catalog}
              storeSlug={storeSlug}
              navigation={safeNavigation}
              settingsData={mergedSettings}
              colorSchemes={resolvedManifest.colorSchemes}
              routeEntity={routeEntity}
              isPreview={isPreview}
              isDesignMode={isDesignMode}
            />
          </SectionFrame>
        </SectionErrorBoundary>
      );
    });
  };

  const contextValue: OS2EditorContextValue = editorContext ?? {
    isDesignMode: false,
    selectedTarget: null,
    hoveredTarget: null,
  };

  const extraFontsHref = isDesignMode
    ? null
    : buildGoogleFontsHref(
        collectStorefrontFontValues({
          headingFont: resolvedTokens.headingFont,
          bodyFont: resolvedTokens.bodyFont,
          sections: [
            ...Object.values(normalizedHeader.sections),
            ...Object.values(normalizedPage.sections),
            ...Object.values(normalizedFooter.sections),
          ],
          extraFonts: resolvedManifest.googleFonts,
        }),
      );

  return (
    <OS2EditorProvider value={contextValue}>
      {extraFontsHref ? (
        <link rel="stylesheet" href={extraFontsHref} precedence="default" />
      ) : null}
      <div
        style={{
          ...themeVars,
          fontFamily: resolvedTokens.bodyFont,
        }}
        className={`flex flex-col w-full overflow-x-clip bg-[var(--brand-bg,#ffffff)] text-[var(--brand-text,#0f0e0d)] antialiased ${
          isDesignMode ? "min-h-full" : "min-h-screen"
        }`}
        onClick={() => {
          if (isDesignMode) {
            editorContext?.onSelectTarget?.(null);
          }
        }}
      >
        {renderGroup("header", normalizedHeader)}
        <main className="flex-1 flex flex-col w-full min-w-0">
          {renderGroup("page", normalizedPage)}
        </main>
        {renderGroup("footer", normalizedFooter)}
      </div>
    </OS2EditorProvider>
  );
}

export const OS2ThemeRenderer = React.memo(OS2ThemeRendererInner);
