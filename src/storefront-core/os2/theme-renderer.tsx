"use client";

import React from "react";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  resolveBorderRadius,
  resolveNavbarHeight,
} from "@/src/storefront-core/layout-utils";
import {
  DEFAULT_TEMPLATE_ID,
  buildGoogleFontsHref,
  collectOS2GoogleFonts,
  getTemplateManifest,
  isOS2Manifest,
} from "@/src/templates/registry";
import type {
  OS2PageTemplateJson,
  OS2RouteEntity,
  OS2Scope,
  OS2SectionGroupJson,
  OS2SectionInstance,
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
import { buildCheckoutThemeTokens } from "@/src/lib/checkout/theme-tokens";

class SectionErrorBoundary extends React.Component<
  { sectionId: string; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { sectionId: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-center text-xs text-black/60 border border-dashed border-black/15">
          Section &ldquo;{this.props.sectionId}&rdquo; failed to render.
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
  if (manifest) return manifest;
  const candidate = getTemplateManifest(templateId);
  if (isOS2Manifest(candidate)) return candidate;
  return getTemplateManifest(DEFAULT_TEMPLATE_ID) as TemplateManifestV2;
}

function asSectionRecord(
  input: unknown,
): { sections: Record<string, OS2SectionInstance>; order: string[] } {
  if (!input || typeof input !== "object") return { sections: {}, order: [] };
  const rec = input as Record<string, unknown>;
  const sections =
    rec.sections && typeof rec.sections === "object"
      ? (rec.sections as Record<string, OS2SectionInstance>)
      : {};
  const order = Array.isArray(rec.order)
    ? (rec.order.filter((id) => typeof id === "string") as string[])
    : Object.keys(sections);
  return { sections, order };
}

export function OS2ThemeRenderer({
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

  const mergedSettings: Record<string, unknown> = {
    ...resolvedManifest.brandDefaults,
    ...settingsData,
  };

  const resolvedBg =
    typeof mergedSettings.backgroundColor === "string" &&
    mergedSettings.backgroundColor
      ? mergedSettings.backgroundColor
      : resolvedManifest.brandDefaults.backgroundColor;
  const resolvedText =
    typeof mergedSettings.textColor === "string" && mergedSettings.textColor
      ? mergedSettings.textColor
      : resolvedManifest.brandDefaults.textColor;
  const resolvedPrimary =
    typeof mergedSettings.primaryColor === "string" &&
    mergedSettings.primaryColor
      ? mergedSettings.primaryColor
      : resolvedManifest.brandDefaults.primaryColor;
  const resolvedSecondary =
    typeof mergedSettings.secondaryColor === "string" &&
    mergedSettings.secondaryColor
      ? mergedSettings.secondaryColor
      : resolvedManifest.brandDefaults.secondaryColor;
  const resolvedHeadingFont =
    typeof mergedSettings.headingFont === "string" && mergedSettings.headingFont
      ? mergedSettings.headingFont
      : resolvedManifest.brandDefaults.headingFont;
  const resolvedBodyFont =
    typeof mergedSettings.bodyFont === "string" && mergedSettings.bodyFont
      ? mergedSettings.bodyFont
      : resolvedManifest.brandDefaults.bodyFont;
  const rawBorderRadius =
    typeof mergedSettings.borderRadius === "string" && mergedSettings.borderRadius
      ? mergedSettings.borderRadius
      : resolvedManifest.brandDefaults.borderRadius || "soft";
  const resolvedRadius = resolveBorderRadius(rawBorderRadius);
  const resolvedNavHeight = resolveNavbarHeight(
    typeof mergedSettings.navbarHeight === "string"
      ? mergedSettings.navbarHeight
      : resolvedManifest.brandDefaults.navbarHeight,
  );
  const checkoutTokens = buildCheckoutThemeTokens({
    primaryColor: resolvedPrimary,
    accentColor: resolvedSecondary,
    borderRadius: rawBorderRadius,
  });

  const themeVars = {
    ...checkoutTokens,
    "--brand-bg": resolvedBg,
    "--brand-text": resolvedText,
    "--brand-primary": resolvedPrimary,
    "--brand-secondary": resolvedSecondary,
    "--brand-on-primary": checkoutTokens["--co-brand-fg"],
    "--brand-radius": resolvedRadius,
    "--primary-color": resolvedPrimary,
    "--color-bg-primary": resolvedBg,
    "--color-text-primary": resolvedText,
    "--color-brand-primary": resolvedPrimary,
    "--color-brand-secondary": resolvedSecondary,
    "--color-on-brand": checkoutTokens["--co-brand-fg"],
    "--font-heading": resolvedHeadingFont,
    "--font-body": resolvedBodyFont,
    "--radius-storefront": resolvedRadius,
    "--navbar-height": resolvedNavHeight,
    "--os2-container-max":
      typeof mergedSettings.containerWidth === "string"
        ? mergedSettings.containerWidth
        : "1200px",
  } as React.CSSProperties;

  const renderGroup = (scope: OS2Scope, raw: unknown) => {
    const group = asSectionRecord(raw);
    return group.order.map((sectionId, idx) => {
      const instance = group.sections[sectionId];
      if (!instance) return null;
      if (instance.disabled && !isDesignMode) return null;

      const SectionComponent = bundle.sections[instance.type];
      if (!SectionComponent) return null;

      const schema = resolvedManifest.os2Sections[instance.type];
      const label = schema?.name ?? instance.type;
      const removable =
        scope === "page" ? (schema?.limit ?? 99) > 1 || schema?.limit === undefined : scope === "header" || scope === "footer" ? true : false;
      const duplicatable = (schema?.limit ?? 99) > 1;

      return (
        <SectionErrorBoundary key={sectionId} sectionId={sectionId}>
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
              settings={instance.settings ?? {}}
              blocks={instance.blocks ?? {}}
              blockOrder={
                Array.isArray(instance.blockOrder)
                  ? instance.blockOrder
                  : Object.keys(instance.blocks ?? {})
              }
              canvas={instance.canvas}
              storeData={storeData}
              catalog={catalog}
              storeSlug={storeSlug}
              navigation={navigation}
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

  const extraFontsHref = buildGoogleFontsHref(
    collectOS2GoogleFonts(
      mergedSettings,
      [headerGroup, pageTemplate, footerGroup],
      resolvedManifest.googleFonts,
    ),
  );

  return (
    <OS2EditorProvider value={contextValue}>
      {extraFontsHref ? (
        <link rel="stylesheet" href={extraFontsHref} precedence="default" />
      ) : null}
      <div
        style={themeVars}
        className={`flex flex-col w-full bg-[var(--brand-bg,#ffffff)] text-[var(--brand-text,#0f0e0d)] antialiased ${
          isDesignMode ? "min-h-full" : "min-h-screen"
        }`}
        onClick={() => {
          if (isDesignMode) {
            editorContext?.onSelectTarget?.(null);
          }
        }}
      >
        {renderGroup("header", headerGroup)}
        <main className="flex-1 flex flex-col w-full">
          {renderGroup("page", pageTemplate)}
        </main>
        {renderGroup("footer", footerGroup)}
      </div>
    </OS2EditorProvider>
  );
}
