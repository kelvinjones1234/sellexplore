"use client";

import React from "react";
import Link from "next/link";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import {
  AtelierProductCard,
  type AtelierProductCardOptions,
} from "./product-card";

function readPaddingY(value: unknown, fallback = "py-7 @sm:py-12"): string {
  if (value === "compact") return "py-4 @sm:py-7";
  if (value === "spacious") return "py-10 @sm:py-16";
  return fallback;
}

function readCardOptions(
  settings: Record<string, unknown>,
): AtelierProductCardOptions {
  return {
    showQuickAdd: settings.showQuickAdd !== false,
    showDiscount: settings.showDiscount !== false,
    addLabel:
      typeof settings.cardAddLabel === "string" ? settings.cardAddLabel : "Add",
    selectLabel:
      typeof settings.cardSelectLabel === "string"
        ? settings.cardSelectLabel
        : "Select",
    soldOutLabel:
      typeof settings.cardSoldOutLabel === "string"
        ? settings.cardSoldOutLabel
        : "Sold out",
    imageAspect:
      settings.cardImageAspect === "square" ||
      settings.cardImageAspect === "landscape"
        ? settings.cardImageAspect
        : "portrait",
  };
}

export function HeroBannerSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  canvas,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      settingKey: "backgroundImage",
      label: "Hero Background",
      mode: "single",
    });
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];

  const bgImage =
    typeof settings.backgroundImage === "string"
      ? settings.backgroundImage.trim()
      : "";
  const fullWidth = settings.fullWidth === true;
  const showBorder = settings.showBorder !== false;
  const customTextColor =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : "";
  const resolvedTextColor =
    customTextColor ||
    (bgImage ? "#FFFFFF" : (scheme?.text ?? "var(--brand-text, #0f0e0d)"));
  const paddingYClass =
    settings.paddingY === "compact"
      ? "py-2 @sm:py-3"
      : settings.paddingY === "spacious"
        ? "py-8 @sm:py-12"
        : "pt-5 @sm:pt-7 pb-3 @sm:pb-4";
  const heroOverlay = extractOverlayProps(settings, {
    defaultStyle: "solid",
    defaultOpacity: 35,
    defaultColor: "#000000",
  });
  const alignment = settings.alignment === "center" ? "center" : "left";
  const height =
    settings.height === "compact"
      ? "py-10 @sm:py-14"
      : settings.height === "tall"
        ? "py-16 @sm:py-28"
        : "py-12 @sm:py-20";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const mobileIds: string[] = [];
  for (const blockId of blockOrder) {
    const block = blocks[blockId];
    if (!block || block.disabled) continue;
    if (block.type === "eyebrow" || block.type === "heading" || block.type === "text") {
      mobileIds.push(`${sectionId}-${blockId}-text`);
    } else if (block.type === "buttons") {
      mobileIds.push(`${sectionId}-${blockId}-primary`, `${sectionId}-${blockId}-secondary`);
    }
  }

  return (
    <section
      className={`w-full ${fullWidth ? "" : "px-3 @sm:px-6"} ${paddingYClass}`}
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      <div
        data-os2-image-trigger={isDesignMode ? "true" : undefined}
        onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
        className={`group/os2img relative mx-auto overflow-hidden ${showBorder && !fullWidth ? "border border-[var(--brand-border,#e5e7eb)]" : ""} px-4 @sm:px-12 ${height} ${
          isDesignMode ? "cursor-pointer" : ""
        } ${isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""}`}
        style={{
          maxWidth: fullWidth ? "100%" : "var(--os2-container-max, 1200px)",
          borderRadius: fullWidth ? "0px" : "var(--brand-radius, 1rem)",
          backgroundColor: bgImage
            ? "#0F0E0D"
            : (scheme?.surface ?? "var(--brand-surface-subtle, #f2f4f5)"),
          color: resolvedTextColor,
        }}
      >
        {isDesignMode && (
          <OS2ImageEditBadge
            position="top-right"
            hasImage={Boolean(bgImage)}
            label={bgImage ? "Edit image" : "Add background"}
            isActive={isActiveImageTarget}
            invScale={invScale}
            onClick={(e) => openImageEditor(e, false)}
          />
        )}
        {bgImage ? (
          <>
            <img
              src={bgImage}
              alt=""
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover"
            />
            {renderOverlay(heroOverlay, {
              brandColor: "var(--brand-primary, #bc5633)",
            })}
          </>
        ) : null}

        <div
          className={`relative z-20 flex flex-col gap-3 @sm:gap-4 w-full min-w-0 break-words ${
            alignment === "center"
              ? "items-center text-center mx-auto max-w-2xl"
              : "items-start text-left max-w-2xl"
          }`}
        >
          {blockOrder.map((blockId) => {
            const block = blocks[blockId];
            if (!block || block.disabled) return null;

            if (block.type === "eyebrow") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="p"
                  label="Eyebrow Label"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-[11px] @sm:text-xs font-semibold uppercase tracking-[0.14em] break-words block"
                  style={{
                    color: bgImage
                      ? "#e5e7eb"
                      : "var(--brand-secondary, #787574)",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={480}
                />
              );
            }

            if (block.type === "heading") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="h1"
                  label="Heading"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-3xl @sm:text-5xl font-semibold tracking-[-0.04em] leading-[1.08] break-words block"
                  style={{
                    color: resolvedTextColor,
                    fontFamily: "var(--font-heading, inherit)",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={180}
                  maxWidth={760}
                />
              );
            }

            if (block.type === "text") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="p"
                  label="Body Text"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-sm @sm:text-base opacity-80 leading-relaxed max-w-xl break-words block"
                  style={{
                    color: resolvedTextColor,
                  }}
                  resizable={true}
                  minWidth={160}
                  maxWidth={680}
                />
              );
            }

            if (block.type === "buttons") {
              const rawPLabel =
                typeof block.settings.primaryLabel === "string"
                  ? block.settings.primaryLabel
                  : "";
              const pLabel = resolveDynamicString(rawPLabel, ctx);
              const pHref =
                typeof block.settings.primaryHref === "string"
                  ? block.settings.primaryHref
                  : "/categories";
              const rawSLabel =
                typeof block.settings.secondaryLabel === "string"
                  ? block.settings.secondaryLabel
                  : "";
              const sLabel = resolveDynamicString(rawSLabel, ctx);
              const sHref =
                typeof block.settings.secondaryHref === "string"
                  ? block.settings.secondaryHref
                  : "/about";

              return (
                <div
                  key={blockId}
                  className={`pt-2 flex flex-wrap items-center gap-2.5 w-full ${
                    alignment === "center" ? "justify-center" : ""
                  }`}
                >
                  {pLabel ? (
                    <OS2CanvasButton
                      id={`${sectionId}-${blockId}-primary`}
                      canvas={canvas}
                      label="Primary Button"
                      defaultText={pLabel}
                      defaultHref={pHref}
                      storeSlug={storeSlug}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
                      style={{
                        backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                        color: "var(--co-brand-fg, #ffffff)",
                        borderRadius: "var(--brand-radius, 0.75rem)",
                        fontWeight: "600",
                      }}
                      resizable={true}
                      minWidth={120}
                      maxWidth={360}
                    />
                  ) : null}
                  {sLabel ? (
                    <OS2CanvasButton
                      id={`${sectionId}-${blockId}-secondary`}
                      canvas={canvas}
                      label="Secondary Button"
                      defaultText={sLabel}
                      defaultHref={sHref}
                      storeSlug={storeSlug}
                      className={`inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-medium border active:scale-[0.96] transition-[background-color,transform] duration-150 ${
                        bgImage
                          ? "border-white text-white hover:bg-[#262422]"
                          : "border-[var(--brand-border-strong,#d1d5db)] hover:bg-[var(--brand-surface-hover,#f2f4f5)]"
                      }`}
                      style={{
                        borderRadius: "var(--brand-radius, 0.75rem)",
                        borderWidth: "1px",
                        borderStyle: "solid",
                        borderColor: bgImage ? "#FFFFFF" : "var(--brand-border-strong, #d1d5db)",
                        color: resolvedTextColor,
                      }}
                      resizable={true}
                      minWidth={120}
                      maxWidth={360}
                    />
                  ) : null}
                </div>
              );
            }

            return null;
          })}
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={mobileIds}
        />
      )}
    </section>
  );
}

export function FeaturedCollectionSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Featured Collection";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle : "";
  const source =
    typeof settings.collectionSource === "string"
      ? settings.collectionSource
      : "all";
  const limit = typeof settings.limit === "number" ? settings.limit : 8;
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";
  const showViewAll = settings.showViewAll !== false;
  const viewAllLabel =
    typeof settings.viewAllLabel === "string" && settings.viewAllLabel.trim()
      ? settings.viewAllLabel.trim()
      : "View all";
  const viewAllHref =
    typeof settings.viewAllHref === "string" && settings.viewAllHref
      ? settings.viewAllHref
      : "/categories";
  const emptyTitle =
    typeof settings.emptyTitle === "string" && settings.emptyTitle.trim()
      ? settings.emptyTitle.trim()
      : source === "all"
        ? "New arrivals coming soon"
        : "No items in this collection yet";
  const emptyBody =
    typeof settings.emptyBody === "string" && settings.emptyBody.trim()
      ? settings.emptyBody.trim()
      : source === "all"
        ? "Check back shortly — this store is currently stocking its catalog."
        : "Browse all categories or check back soon for new additions.";
  const cardOptions = readCardOptions(settings);

  const products = resolveCollectionSource(source, catalog, {
    limit,
    usePreviewFallback: isPreview || isDesignMode,
  });

  const headingId = `${sectionId}-heading`;
  const subtitleId = `${sectionId}-subtitle`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        ...(scheme?.text ? { color: scheme.text } : {}),
      }}
    >
      <div
        className="mx-auto space-y-4 @sm:space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex items-end justify-between gap-4 min-w-0">
          <div className="min-w-0 flex-1 space-y-0.5">
            <OS2CanvasText
              id={headingId}
              canvas={canvas}
              as="h2"
              label="Section Heading"
              defaultText={heading}
              className="text-lg @sm:text-2xl font-semibold tracking-[-0.03em] break-words block"
              style={{
                color: "var(--brand-text, #0f0e0d)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={140}
              maxWidth={560}
            />
            {subtitle ? (
              <OS2CanvasText
                id={subtitleId}
                canvas={canvas}
                as="p"
                label="Subtitle"
                defaultText={subtitle}
                className="text-xs @sm:text-sm opacity-65 break-words block"
                style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
                resizable={true}
                minWidth={140}
                maxWidth={560}
              />
            ) : null}
          </div>
          {showViewAll ? (
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              label="View All Link"
              defaultText={viewAllLabel}
              defaultHref={viewAllHref}
              storeSlug={storeSlug}
              className="text-xs @sm:text-sm font-medium shrink-0 underline underline-offset-4 opacity-80 hover:opacity-100 inline-flex items-center"
              style={{ color: scheme?.text ?? "var(--brand-text, #0f0e0d)" }}
              resizable={false}
              movable={false}
            />
          ) : null}
        </div>

        {products.length === 0 ? (
          <div
            className="py-10 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-1"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-semibold text-[var(--brand-text,#0f0e0d)]">
              {emptyTitle}
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)] max-w-sm mx-auto">
              {emptyBody}
            </p>
          </div>
        ) : (
          <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
            {products.map((product) => (
              <AtelierProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                cardOptions={cardOptions}
              />
            ))}
          </div>
        )}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId, subtitleId, ctaId]}
        />
      )}
    </section>
  );
}

export function CategoryGridSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { onNavigateInEditor } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Shop by Category";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle.trim() : "";
  const limit = typeof settings.limit === "number" ? settings.limit : 6;
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "4"
        ? "grid-cols-2 @md:grid-cols-4"
        : "grid-cols-2 @md:grid-cols-3";
  const aspectClass =
    settings.cardAspect === "wide"
      ? "aspect-[4/3]"
      : settings.cardAspect === "square"
        ? "aspect-square"
        : settings.cardAspect === "portrait"
          ? "aspect-[4/5]"
          : "aspect-[16/10]";
  const showCardArrow = settings.showCardArrow !== false;

  const categories = resolveStoreCategories(
    catalog,
    isPreview || isDesignMode,
  ).slice(0, limit);

  const cardOverlay = extractOverlayProps(settings, {
    defaultStyle: "gradient",
    defaultOpacity: 65,
    defaultDirection: "to-t",
    defaultColor: "#000000",
    defaultHoverEffect: "lighten",
  });

  if (categories.length === 0) return null;

  const headingId = `${sectionId}-heading`;
  const subtitleId = `${sectionId}-subtitle`;

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        ...(scheme?.text ? { color: scheme.text } : {}),
      }}
    >
      <div
        className="mx-auto space-y-4 @sm:space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="space-y-0.5 min-w-0">
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Section Heading"
            defaultText={heading}
            className="text-lg @sm:text-2xl font-semibold tracking-[-0.03em] break-words block"
            style={{
              color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={140}
            maxWidth={560}
          />
          {subtitle ? (
            <OS2CanvasText
              id={subtitleId}
              canvas={canvas}
              as="p"
              label="Subtitle"
              defaultText={subtitle}
              className="text-xs @sm:text-sm opacity-65 break-words block"
              style={{ color: scheme?.text ?? "var(--brand-text-secondary, #6e6a68)" }}
              resizable={true}
              minWidth={140}
              maxWidth={560}
            />
          ) : null}
        </div>
        <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={resolveHref(`/categories/${cat.slug}`)}
              onClick={(e) => {
                if (isDesignMode) {
                  e.preventDefault();
                  onNavigateInEditor?.("/categories/[slug]");
                }
              }}
              className={`group relative ${aspectClass} overflow-hidden border border-[var(--brand-border,#e5e7eb)] bg-[var(--brand-surface-subtle,#f2f4f5)] active:scale-[0.98] transition-transform duration-150 min-w-0`}
              style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
            >
              {cat.image ? (
                <img
                  src={cat.image}
                  alt={cat.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : null}
              {renderOverlay(cardOverlay, {
                brandColor: "var(--brand-primary, #bc5633)",
              })}
              <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 min-w-0 text-white">
                <span className="text-sm font-semibold tracking-[-0.01em] truncate">
                  {cat.name}
                </span>
                {showCardArrow ? (
                  <span className="text-xs opacity-80 shrink-0">→</span>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId, subtitleId]}
        />
      )}
    </section>
  );
}
