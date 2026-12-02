"use client";

import React from "react";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  resolveBorderRadius,
  resolveNavbarHeight,
} from "@/src/storefront-core/layout-utils";
import {
  buildGoogleFontsHref,
  collectOS2GoogleFonts,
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
  manifest: TemplateManifestV2;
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

  const mergedSettings: Record<string, unknown> = {
    ...manifest.brandDefaults,
    ...settingsData,
  };

  const resolvedBg =
    typeof mergedSettings.backgroundColor === "string" &&
    mergedSettings.backgroundColor
      ? mergedSettings.backgroundColor
      : manifest.brandDefaults.backgroundColor;
  const resolvedText =
    typeof mergedSettings.textColor === "string" && mergedSettings.textColor
      ? mergedSettings.textColor
      : manifest.brandDefaults.textColor;
  const resolvedPrimary =
    typeof mergedSettings.primaryColor === "string" &&
    mergedSettings.primaryColor
      ? mergedSettings.primaryColor
      : manifest.brandDefaults.primaryColor;
  const resolvedSecondary =
    typeof mergedSettings.secondaryColor === "string" &&
    mergedSettings.secondaryColor
      ? mergedSettings.secondaryColor
      : manifest.brandDefaults.secondaryColor;
  const resolvedHeadingFont =
    typeof mergedSettings.headingFont === "string" && mergedSettings.headingFont
      ? mergedSettings.headingFont
      : manifest.brandDefaults.headingFont;
  const resolvedBodyFont =
    typeof mergedSettings.bodyFont === "string" && mergedSettings.bodyFont
      ? mergedSettings.bodyFont
      : manifest.brandDefaults.bodyFont;
  const resolvedRadius = resolveBorderRadius(
    typeof mergedSettings.borderRadius === "string"
      ? mergedSettings.borderRadius
      : manifest.brandDefaults.borderRadius,
  );
  const resolvedNavHeight = resolveNavbarHeight(
    typeof mergedSettings.navbarHeight === "string"
      ? mergedSettings.navbarHeight
      : manifest.brandDefaults.navbarHeight,
  );

  const themeVars = {
    "--brand-bg": resolvedBg,
    "--brand-text": resolvedText,
    "--brand-primary": resolvedPrimary,
    "--brand-secondary": resolvedSecondary,
    "--brand-radius": resolvedRadius,
    "--primary-color": resolvedPrimary,
    "--color-bg-primary": resolvedBg,
    "--color-text-primary": resolvedText,
    "--color-brand-primary": resolvedPrimary,
    "--color-brand-secondary": resolvedSecondary,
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

      const schema = manifest.os2Sections[instance.type];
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
              colorSchemes={manifest.colorSchemes}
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
      manifest.googleFonts,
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
