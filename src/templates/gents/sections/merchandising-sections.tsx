"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { StorefrontIcon } from "@/src/storefront-core/storefront-icon";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import { resolveTextStyles } from "@/src/storefront-core/layout-utils";
import { useResolvedContent } from "@/src/storefront-core/use-scaled-text-style";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasIcon,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2ColorScheme, OS2SectionRenderProps } from "@/src/templates/os2.types";
import {
  GentsProductCard,
  type GentsBadgeTone,
  type GentsProductCardOptions,
} from "./product-card";

function readGentsPaddingY(value: unknown, fallback = "py-12 @md:py-16"): string {
  if (value === "compact") return "py-7 @md:py-10";
  if (value === "spacious") return "py-16 @md:py-24";
  return fallback;
}

function readGentsCardOptions(
  settings: Record<string, unknown>,
): GentsProductCardOptions {
  return {
    showQuickAdd: settings.showQuickAdd !== false,
    showBadges: settings.showBadges !== false,
    quickAddLabel:
      typeof settings.quickAddLabel === "string"
        ? settings.quickAddLabel
        : "Quick Add",
    selectOptionsLabel:
      typeof settings.selectOptionsLabel === "string"
        ? settings.selectOptionsLabel
        : "Select Options",
    soldOutLabel:
      typeof settings.soldOutLabel === "string"
        ? settings.soldOutLabel
        : "Sold Out",
    imageAspect:
      settings.cardImageAspect === "square" ||
      settings.cardImageAspect === "portrait"
        ? settings.cardImageAspect
        : "editorial",
  };
}

function resolveGentsScheme(
  schemeId: unknown,
  colorSchemes?: Record<string, OS2ColorScheme>,
) {
  const key = typeof schemeId === "string" ? schemeId : "scheme-1";
  if (key === "scheme-1") return undefined;
  return colorSchemes?.[key];
}

function MobileValueTickerSlide({
  layout,
  iconId,
  titleId,
  descId,
  iconName,
  title,
  description,
}: {
  layout: ReturnType<typeof canvasToLayoutShape>;
  iconId: string;
  titleId: string;
  descId: string;
  iconName: string;
  title: string;
  description: string;
}) {
  const resolvedTitle = useResolvedContent(layout, titleId, title);
  const resolvedDesc = useResolvedContent(layout, descId, description);
  const titleStyles = resolveTextStyles(layout, titleId, undefined, {
    fontWeight: "600",
  });
  const descStyles = resolveTextStyles(layout, descId);

  return (
    <div className="w-full shrink-0 flex flex-col items-center gap-2.5 text-center px-2">
      <StorefrontIcon
        layout={layout}
        id={iconId}
        defaults={{
          name: iconName,
          size: 20,
          color: "var(--brand-text-muted, #787574)",
        }}
      />
      <div className="space-y-1">
        <h3
          className="text-[11px] font-semibold uppercase tracking-[0.16em]"
          style={titleStyles}
        >
          {resolvedTitle}
        </h3>
        <p
          className="text-xs text-[var(--brand-text-muted,#787574)] leading-relaxed max-w-[260px] mx-auto"
          style={descStyles}
        >
          {resolvedDesc}
        </p>
      </div>
    </div>
  );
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
      defaultUrl: "/templates/gents/hero.jpg",
    });
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const backgroundImage =
    typeof settings.backgroundImage === "string"
      ? settings.backgroundImage.trim()
      : "";
  const imageOpacity =
    typeof settings.imageOpacity === "number" &&
    Number.isFinite(settings.imageOpacity)
      ? Math.min(1, Math.max(0.1, settings.imageOpacity / 100))
      : 0.45;
  const heroBgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";
  const isCentered = settings.alignment === "center";
  const heightClass =
    settings.height === "compact"
      ? "min-h-[340px] @md:min-h-[420px] py-12 @md:py-16"
      : settings.height === "medium"
        ? "min-h-[420px] @md:min-h-[540px] py-14 @md:py-20"
        : "min-h-[460px] @md:min-h-[620px] py-16 @md:py-24";

  const overlay = extractOverlayProps(settings, {
    defaultStyle: "solid",
    defaultOpacity: 40,
    defaultColor: "#1A1C1C",
  });

  const mobileIds: string[] = [];
  for (const blockId of blockOrder) {
    const block = blocks[blockId];
    if (!block || block.disabled) continue;
    if (block.type === "eyebrow" || block.type === "heading" || block.type === "text") {
      mobileIds.push(`${sectionId}-${blockId}-text`);
    } else if (block.type === "buttons") {
      mobileIds.push(
        `${sectionId}-${blockId}-primary`,
        `${sectionId}-${blockId}-secondary`,
      );
    }
  }

  return (
    <section
      data-os2-image-trigger={isDesignMode ? "true" : undefined}
      onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
      className={`group/os2img relative w-full overflow-hidden flex items-center ${heroBgColor ? "" : "bg-gradient-to-tr from-[#1A1C1C] via-[#2F3A39] to-[#4A4742]"} ${heightClass} ${
        isDesignMode ? "cursor-pointer" : ""
      } ${isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""}`}
      style={heroBgColor ? { backgroundColor: heroBgColor } : undefined}
    >
      {isDesignMode && (
        <OS2ImageEditBadge
          position="top-right"
          hasImage={Boolean(backgroundImage)}
          label={backgroundImage ? "Edit image" : "Add background"}
          isActive={isActiveImageTarget}
          invScale={invScale}
          onClick={(e) => openImageEditor(e, false)}
        />
      )}
      {backgroundImage ? (
        <img
          src={backgroundImage}
          alt={storeData.store_name || "Hero editorial"}
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          style={{ opacity: imageOpacity }}
        />
      ) : null}

      {renderOverlay(overlay)}

      <div
        className={`relative z-20 mx-auto w-full px-5 @md:px-10 flex flex-col ${
          isCentered ? "items-center text-center" : "items-start text-left"
        }`}
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div
          className={`flex flex-col gap-5 @md:gap-7 w-full max-w-3xl min-w-0 ${
            isCentered ? "items-center" : "items-start"
          }`}
        >
          {blockOrder.map((blockId) => {
            const block = blocks[blockId];
            if (!block || block.disabled) return null;

            if (block.type === "eyebrow") {
              const rawText =
                typeof block.settings.text === "string"
                  ? block.settings.text
                  : "";
              const text = resolveDynamicString(rawText, ctx);
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="p"
                  label="Eyebrow Label"
                  defaultText={text}
                  className="text-[10px] @md:text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85 block"
                  style={{ color: "rgba(255,255,255,0.85)" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={500}
                />
              );
            }

            if (block.type === "heading") {
              const rawText =
                typeof block.settings.text === "string"
                  ? block.settings.text
                  : "";
              const text = resolveDynamicString(rawText, ctx);
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="h1"
                  label="Hero Heading"
                  defaultText={text}
                  className="text-white italic uppercase font-semibold tracking-tight leading-[0.94] whitespace-pre-line break-words max-w-full py-1 block"
                  style={{
                    color: "#FFFFFF",
                    fontFamily: "var(--font-heading, inherit)",
                    fontSize: "clamp(2.4rem, 7.8vw, 6.25rem)",
                    fontStyle: "italic",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600", fontStyle: "italic" }}
                  resizable={true}
                  minWidth={200}
                  maxWidth={960}
                />
              );
            }

            if (block.type === "text") {
              const rawText =
                typeof block.settings.text === "string"
                  ? block.settings.text
                  : "";
              const text = resolveDynamicString(rawText, ctx);
              if (!text) return null;
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="p"
                  label="Hero Copy"
                  defaultText={text}
                  className="text-sm @md:text-base text-white/85 leading-relaxed max-w-lg break-words block"
                  style={{ color: "rgba(255,255,255,0.85)" }}
                  resizable={true}
                  minWidth={160}
                  maxWidth={700}
                />
              );
            }

            if (block.type === "buttons") {
              const primaryLabel = resolveDynamicString(
                typeof block.settings.primaryLabel === "string"
                  ? block.settings.primaryLabel
                  : "Explore Now",
                ctx,
              );
              const primaryHref =
                typeof block.settings.primaryHref === "string" &&
                block.settings.primaryHref
                  ? block.settings.primaryHref
                  : "/categories";
              const secondaryLabel = resolveDynamicString(
                typeof block.settings.secondaryLabel === "string"
                  ? block.settings.secondaryLabel
                  : "",
                ctx,
              );
              const secondaryHref =
                typeof block.settings.secondaryHref === "string" &&
                block.settings.secondaryHref
                  ? block.settings.secondaryHref
                  : "/about";
              return (
                <div
                  key={blockId}
                  className={`pt-2 @md:pt-4 flex flex-wrap items-center gap-6 ${
                    isCentered ? "justify-center" : ""
                  }`}
                >
                  <OS2CanvasButton
                    id={`${sectionId}-${blockId}-primary`}
                    canvas={canvas}
                    label="Primary Button"
                    defaultText={primaryLabel}
                    defaultHref={primaryHref}
                    storeSlug={storeSlug}
                    className="inline-flex items-center justify-center gap-3 min-h-[44px] px-1 text-white text-xs font-semibold uppercase tracking-[0.18em] border-b border-white/70 hover:border-white transition-colors duration-200"
                    style={{
                      color: "#FFFFFF",
                      fontFamily: "var(--font-body, inherit)",
                      fontWeight: "600",
                    }}
                    resizable={true}
                    minWidth={100}
                    maxWidth={360}
                  />
                  {secondaryLabel ? (
                    <OS2CanvasButton
                      id={`${sectionId}-${blockId}-secondary`}
                      canvas={canvas}
                      label="Secondary Button"
                      defaultText={secondaryLabel}
                      defaultHref={secondaryHref}
                      storeSlug={storeSlug}
                      className="inline-flex items-center justify-center gap-3 min-h-[44px] px-5 border border-white/60 text-white text-xs font-semibold uppercase tracking-[0.18em] hover:border-white transition-colors duration-200"
                      style={{
                        color: "#FFFFFF",
                        fontFamily: "var(--font-body, inherit)",
                        fontWeight: "600",
                      }}
                      resizable={true}
                      minWidth={100}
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

export function ValuesTickerSection({
  sectionId,
  settings,
  blocks,
  blockOrder,
  canvas,
  colorSchemes,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme = resolveGentsScheme(settings.colorScheme, colorSchemes);
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const activeIds = useMemo(
    () => blockOrder.filter((id) => blocks[id] && !blocks[id].disabled),
    [blockOrder, blocks],
  );
  const autoRotate = settings.autoRotateMobile !== false && !isDesignMode;
  const [mobileIndex, setMobileIndex] = useState(0);

  useEffect(() => {
    if (!autoRotate || activeIds.length <= 1) return undefined;
    const timer = setInterval(() => {
      setMobileIndex((prev) => (prev + 1) % activeIds.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [autoRotate, activeIds.length]);

  if (activeIds.length === 0) return null;

  const safeMobileIndex = mobileIndex % activeIds.length;
  const gridColsClass =
    activeIds.length >= 4
      ? "@md:grid-cols-4"
      : activeIds.length === 2
        ? "@md:grid-cols-2"
        : "@md:grid-cols-3";

  const mobileIds = activeIds.flatMap((blockId) => [
    `${sectionId}-${blockId}-icon`,
    `${sectionId}-${blockId}-title`,
    `${sectionId}-${blockId}-desc`,
  ]);
  const layoutShape = canvasToLayoutShape(canvas);

  return (
    <section
      className={`w-full ${readGentsPaddingY(settings.paddingY, "py-8")} bg-[var(--brand-surface-subtle,#FAFAFA)] border-b border-[var(--brand-border,#E5E7EB)] overflow-hidden`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        color: scheme?.text ?? "var(--brand-text, #171717)",
      }}
    >
      <div
        className="mx-auto px-5 @md:px-10"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        {/* Desktop 3-column grid */}
        <div className={`hidden @md:grid ${gridColsClass} gap-8 text-left`}>
          {activeIds.map((blockId) => {
            const block = blocks[blockId];
            if (!block) return null;
            const iconName =
              typeof block.settings.icon === "string"
                ? block.settings.icon
                : "shield-check";
            const title =
              typeof block.settings.title === "string"
                ? block.settings.title
                : "";
            const description =
              typeof block.settings.description === "string"
                ? block.settings.description
                : "";
            return (
              <div key={blockId} className="flex flex-col items-start gap-3 min-w-0">
                <OS2CanvasIcon
                  id={`${sectionId}-${blockId}-icon`}
                  canvas={canvas}
                  label="Pillar Icon"
                  defaultIcon={iconName}
                  defaultSize={20}
                  defaultColor="var(--brand-text-muted, #787574)"
                  minWidth={8}
                  maxWidth={72}
                  resizable={true}
                  movable={true}
                />
                <div className="space-y-1 w-full min-w-0">
                  <OS2CanvasText
                    id={`${sectionId}-${blockId}-title`}
                    canvas={canvas}
                    as="h3"
                    label="Pillar Title"
                    defaultText={title}
                    className="text-[11px] font-semibold uppercase tracking-[0.16em] block"
                    style={{
                      color: "var(--brand-text, #171717)",
                      fontWeight: "600",
                    }}
                    defaults={{ fontWeight: "600" }}
                    resizable={true}
                    minWidth={80}
                    maxWidth={360}
                  />
                  <OS2CanvasText
                    id={`${sectionId}-${blockId}-desc`}
                    canvas={canvas}
                    as="p"
                    label="Pillar Description"
                    defaultText={description}
                    className="text-xs text-[var(--brand-text-muted,#787574)] leading-relaxed break-words block"
                    style={{ color: "var(--brand-text-muted, #787574)" }}
                    resizable={true}
                    minWidth={120}
                    maxWidth={400}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile single-item rotating ticker */}
        <div className="@md:hidden overflow-hidden">
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${safeMobileIndex * 100}%)` }}
          >
            {activeIds.map((blockId) => {
              const block = blocks[blockId];
              if (!block) return null;
              const iconName =
                typeof block.settings.icon === "string"
                  ? block.settings.icon
                  : "shield-check";
              const title =
                typeof block.settings.title === "string"
                  ? block.settings.title
                  : "";
              const description =
                typeof block.settings.description === "string"
                  ? block.settings.description
                  : "";
              return (
                <MobileValueTickerSlide
                  key={blockId}
                  layout={layoutShape}
                  iconId={`${sectionId}-${blockId}-icon`}
                  titleId={`${sectionId}-${blockId}-title`}
                  descId={`${sectionId}-${blockId}-desc`}
                  iconName={iconName}
                  title={title}
                  description={description}
                />
              );
            })}
          </div>
          {activeIds.length > 1 ? (
            <div className="flex items-center justify-center gap-1.5 mt-4">
              {activeIds.map((blockId, idx) => (
                <button
                  key={blockId}
                  type="button"
                  onClick={() => setMobileIndex(idx)}
                  aria-label={`View value ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-colors duration-200 cursor-pointer ${
                    idx === safeMobileIndex
                      ? "w-5 bg-[var(--brand-text,#171717)]"
                      : "w-1.5 bg-[var(--brand-border-strong,#CCCCCC)]"
                  }`}
                />
              ))}
            </div>
          ) : null}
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

export function EditorialCategoryListSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const scheme = resolveGentsScheme(settings.colorScheme, colorSchemes);
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const showCounts = settings.showCounts !== false;
  const showCta = settings.showCta !== false;
  const emptyText =
    typeof settings.emptyText === "string" && settings.emptyText.trim()
      ? settings.emptyText.trim()
      : "Add product categories in your dashboard to showcase them here.";

  const maxCategories =
    typeof settings.maxCategories === "number" && settings.maxCategories > 0
      ? settings.maxCategories
      : 6;
  const description =
    typeof settings.description === "string" ? settings.description : "";
  const ctaLabel =
    typeof settings.ctaLabel === "string" && settings.ctaLabel
      ? settings.ctaLabel
      : "View All Products";
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";

  const categories = useMemo(() => {
    const rawCats = resolveStoreCategories(catalog, isPreview || isDesignMode);
    const counts = new Map<string, number>();
    for (const p of catalog?.products ?? []) {
      if (p.categoryId) {
        counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
      }
    }
    const rawCountById = new Map(
      (catalog?.categories ?? []).map((c) => [c.id, c.productCount]),
    );
    return rawCats.slice(0, maxCategories).map((cat) => ({
      ...cat,
      productCount: rawCountById.get(cat.id) ?? counts.get(cat.id) ?? 0,
    }));
  }, [catalog, isPreview, isDesignMode, maxCategories]);

  const midpoint = Math.ceil(categories.length / 2);
  const leftCategories = categories.slice(0, midpoint);
  const rightCategories = categories.slice(midpoint);

  const descId = `${sectionId}-description`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full ${readGentsPaddingY(settings.paddingY)} bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#E5E7EB)] overflow-hidden`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        color: scheme?.text ?? "var(--brand-text, #171717)",
      }}
    >
      <div
        className="mx-auto px-5 @md:px-10"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        {categories.length === 0 ? (
          <div className="py-10 text-center text-xs uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)]">
            {emptyText}
          </div>
        ) : (
          <div className="flex flex-col @md:flex-row items-center justify-center gap-6 @md:gap-10 @lg:gap-14 py-4">
            {/* Left Staggered Column */}
            <div className="w-full @md:w-1/2 flex flex-col items-center @md:items-end justify-center gap-4 @md:gap-8">
              {leftCategories.map((cat, i) => (
                <Link
                  key={cat.id}
                  href={resolveHref(`/categories/${cat.slug}`)}
                  onClick={(e) => {
                    if (isDesignMode) {
                      e.preventDefault();
                      onNavigateInEditor?.(`/categories/${cat.slug}`);
                    }
                  }}
                  className={`group inline-flex items-start transition-transform duration-200 hover:scale-[1.03] active:scale-[0.96] min-w-0 max-w-full ${
                    i === 1 ? "@md:mr-10 @lg:mr-16" : ""
                  }`}
                >
                  <span
                    className="text-2xl @sm:text-4xl @lg:text-5xl font-medium tracking-tight uppercase text-[var(--brand-text-muted,#A3A3A3)] group-hover:text-[var(--brand-text,#171717)] transition-colors duration-200 truncate"
                    style={{ fontFamily: "var(--font-heading, inherit)" }}
                  >
                    {cat.name}
                  </span>
                  {showCounts ? (
                    <sup className="text-[10px] @sm:text-xs font-medium ml-1.5 mt-1.5 @md:mt-2.5 tabular-nums text-[var(--brand-text-muted,#A3A3A3)] group-hover:text-[var(--brand-text,#171717)] transition-colors duration-200 shrink-0">
                      {cat.productCount}
                    </sup>
                  ) : null}
                </Link>
              ))}
            </div>

            {/* Right Staggered Column */}
            {rightCategories.length > 0 ? (
              <div className="w-full @md:w-1/2 flex flex-col items-center @md:items-start justify-center gap-4 @md:gap-8 @md:mt-6">
                {rightCategories.map((cat, i) => (
                  <Link
                    key={cat.id}
                    href={resolveHref(`/categories/${cat.slug}`)}
                    onClick={(e) => {
                      if (isDesignMode) {
                        e.preventDefault();
                        onNavigateInEditor?.(`/categories/${cat.slug}`);
                      }
                    }}
                    className={`group inline-flex items-start transition-transform duration-200 hover:scale-[1.03] active:scale-[0.96] min-w-0 max-w-full ${
                      i === 1 ? "@md:ml-10 @lg:ml-16" : ""
                    }`}
                  >
                    <span
                      className="text-2xl @sm:text-4xl @lg:text-5xl font-medium tracking-tight uppercase text-[var(--brand-text-muted,#A3A3A3)] group-hover:text-[var(--brand-text,#171717)] transition-colors duration-200 truncate"
                      style={{ fontFamily: "var(--font-heading, inherit)" }}
                    >
                      {cat.name}
                    </span>
                    {showCounts ? (
                      <sup className="text-[10px] @sm:text-xs font-medium ml-1.5 mt-1.5 @md:mt-2.5 tabular-nums text-[var(--brand-text-muted,#A3A3A3)] group-hover:text-[var(--brand-text,#171717)] transition-colors duration-200 shrink-0">
                        {cat.productCount}
                      </sup>
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        )}

        {/* Bottom Description & Bordered CTA */}
        <div className="mt-8 pt-8 border-t border-[var(--brand-border,#E5E7EB)] flex flex-col @md:flex-row justify-between items-center gap-5">
          {description ? (
            <div className="w-full @md:max-w-sm">
              <OS2CanvasText
                id={descId}
                canvas={canvas}
                as="p"
                label="Description"
                defaultText={description}
                className="text-xs text-[var(--brand-text-muted,#787574)] leading-relaxed text-center @md:text-left block"
                style={{ color: "var(--brand-text-muted, #787574)" }}
                resizable={true}
                minWidth={160}
                maxWidth={500}
              />
            </div>
          ) : (
            <div />
          )}
          {showCta ? (
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              label="View All Button"
              defaultText={ctaLabel}
              defaultHref={ctaHref}
              storeSlug={storeSlug}
              className="inline-flex items-center justify-center min-h-[44px] w-full @md:w-auto px-8 border border-[var(--brand-text,#171717)] text-[var(--brand-text,#171717)] text-[10px] font-semibold uppercase tracking-[0.18em] hover:bg-[var(--brand-text,#171717)] hover:text-[var(--brand-bg,#FFFFFF)] active:scale-[0.96] transition-[background-color,color,transform] duration-200"
              style={{
                color: scheme?.text ?? "var(--brand-text, #171717)",
                borderColor: scheme?.text ?? "var(--brand-text, #171717)",
                borderWidth: "1px",
                borderStyle: "solid",
                fontWeight: "600",
              }}
              resizable={true}
              minWidth={140}
              maxWidth={360}
            />
          ) : null}
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[descId, ctaId]}
        />
      )}
    </section>
  );
}

export function ProductRailSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme = resolveGentsScheme(settings.colorScheme, colorSchemes);
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Featured";
  const source =
    typeof settings.collectionSource === "string"
      ? settings.collectionSource
      : "all";
  const limit =
    typeof settings.limit === "number" && settings.limit > 0
      ? settings.limit
      : 8;
  const badgeLabel =
    typeof settings.badgeLabel === "string" ? settings.badgeLabel : "";
  const badgeTone: GentsBadgeTone =
    settings.badgeTone === "sale" || settings.badgeTone === "accent"
      ? settings.badgeTone
      : "dark";
  const showPulseDot = settings.showPulseDot === true;
  const pulseColor =
    typeof settings.pulseColor === "string" && settings.pulseColor.trim()
      ? settings.pulseColor.trim()
      : "#DC2626";
  const showCta = settings.showCta !== false;
  const ctaLabel =
    typeof settings.ctaLabel === "string" ? settings.ctaLabel : "More";
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";
  const emptyText =
    typeof settings.emptyText === "string" && settings.emptyText.trim()
      ? settings.emptyText.trim()
      : `No products match "${source}" yet.`;
  const cardOptions = readGentsCardOptions(settings);

  const products = useMemo(
    () =>
      resolveCollectionSource(source, catalog, {
        limit,
        usePreviewFallback: isPreview || isDesignMode,
      }),
    [source, catalog, limit, isPreview, isDesignMode],
  );

  if (products.length === 0 && !isDesignMode && !isPreview) {
    return null;
  }

  const pulseDotId = `${sectionId}-pulse-dot`;
  const headingId = `${sectionId}-heading`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full ${readGentsPaddingY(settings.paddingY)} bg-[var(--brand-bg,#FAFAFA)] border-b border-[var(--brand-border,#E5E7EB)]`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        color: scheme?.text ?? "var(--brand-text, #171717)",
      }}
    >
      <div
        className="mx-auto px-5 @md:px-10 flex items-center justify-between gap-4 mb-8 @md:mb-10"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {showPulseDot ? (
            <OS2CanvasIcon
              id={pulseDotId}
              canvas={canvas}
              label="Status Indicator"
              defaultIcon="square"
              defaultSize={8}
              defaultColor={pulseColor}
              minWidth={4}
              maxWidth={64}
              resizable={true}
              movable={true}
              wrapperClassName="animate-pulse"
            />
          ) : null}
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Section Heading"
            defaultText={heading}
            display="inline-block"
            className="text-xs font-semibold uppercase tracking-[0.18em] whitespace-nowrap"
            style={{
              color: showPulseDot
                ? pulseColor
                : (scheme?.text ?? "var(--brand-text, #171717)"),
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={100}
            maxWidth={420}
          />
        </div>

        {showCta && ctaLabel ? (
          <OS2CanvasButton
            id={ctaId}
            canvas={canvas}
            label="More Button"
            defaultText={ctaLabel}
            defaultHref={ctaHref}
            storeSlug={storeSlug}
            className="inline-flex items-center justify-center min-h-[40px] px-5 border border-[var(--brand-border-strong,#D1D1D1)] text-[10px] font-semibold uppercase tracking-[0.18em] hover:border-[var(--brand-text,#171717)] hover:bg-[var(--brand-text,#171717)] hover:text-[var(--brand-bg,#FFFFFF)] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-200 shrink-0"
            style={{
              color: scheme?.text ?? "var(--brand-text, #171717)",
              borderColor: "var(--brand-border-strong, #D1D1D1)",
              borderWidth: "1px",
              borderStyle: "solid",
              fontWeight: "600",
            }}
            resizable={true}
            minWidth={72}
            maxWidth={220}
          />
        ) : null}
      </div>

      {products.length === 0 ? (
        <div
          className="mx-auto px-5 @md:px-10 py-10 text-center text-xs uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] border border-dashed border-[var(--brand-border-strong,#D1D1D1)]"
          style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
        >
          {emptyText}
        </div>
      ) : (
        <div
          className="mx-auto px-5 @md:px-10"
          style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
        >
          <div className="flex overflow-x-auto gap-4 @md:gap-6 pb-4 snap-x snap-mandatory">
            {products.map((product) => (
              <div
                key={product.id}
                className="w-[172px] @sm:w-[220px] @md:w-[260px] shrink-0 snap-start"
              >
                <GentsProductCard
                  product={product}
                  storeSlug={storeSlug}
                  badgeLabel={badgeLabel || undefined}
                  badgeTone={badgeTone}
                  cardOptions={cardOptions}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={showPulseDot ? [pulseDotId, headingId, ctaId] : [headingId, ctaId]}
        />
      )}
    </section>
  );
}

export function TabbedCollectionsSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  colorSchemes,
  isPreview,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme = resolveGentsScheme(settings.colorScheme, colorSchemes);
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Featured Collections";
  const limit =
    typeof settings.limit === "number" && settings.limit > 0
      ? settings.limit
      : 8;
  const showAllTab = settings.showAllTab !== false;
  const allTabLabel =
    typeof settings.allTabLabel === "string" && settings.allTabLabel.trim()
      ? settings.allTabLabel.trim()
      : "All";
  const emptyText =
    typeof settings.emptyText === "string" && settings.emptyText.trim()
      ? settings.emptyText.trim()
      : "No items available in this collection yet.";
  const cardOptions = readGentsCardOptions(settings);

  const categories = useMemo(
    () => resolveStoreCategories(catalog, isPreview || isDesignMode),
    [catalog, isPreview, isDesignMode],
  );

  const tabs = useMemo(
    () => [
      ...(showAllTab ? [{ id: "all", label: allTabLabel }] : []),
      ...categories.map((cat) => ({
        id: `category:${cat.id}`,
        label: cat.name,
      })),
    ],
    [categories, showAllTab, allTabLabel],
  );

  const [activeTabId, setActiveTabId] = useState("all");
  const effectiveTab = tabs.some((t) => t.id === activeTabId)
    ? activeTabId
    : (tabs[0]?.id ?? "all");

  const displayedProducts = useMemo(
    () =>
      resolveCollectionSource(effectiveTab, catalog, {
        limit,
        usePreviewFallback: isPreview || isDesignMode,
      }),
    [effectiveTab, catalog, limit, isPreview, isDesignMode],
  );

  const headingId = `${sectionId}-heading`;

  return (
    <section
      className={`w-full ${readGentsPaddingY(settings.paddingY)} bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#E5E7EB)]`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        color: scheme?.text ?? "var(--brand-text, #171717)",
      }}
    >
      <div
        className="mx-auto px-5 @md:px-10"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div className="flex flex-col items-center mb-10 @md:mb-12">
          <div className="mb-7 max-w-full flex justify-center">
            <OS2CanvasText
              id={headingId}
              canvas={canvas}
              as="h2"
              label="Heading"
              defaultText={heading}
              display="inline-block"
              className="text-2xl @md:text-3xl @lg:text-4xl font-medium tracking-tight uppercase text-center"
              style={{
                color: "var(--brand-text, #171717)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "500",
              }}
              defaults={{ fontWeight: "500" }}
              resizable={true}
              minWidth={160}
              maxWidth={680}
            />
          </div>

          <div
            role="tablist"
            aria-label={heading}
            className="flex overflow-x-auto gap-6 @md:gap-10 pb-1 max-w-full"
          >
            {tabs.map((tab) => {
              const isActive = tab.id === effectiveTab;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`shrink-0 min-h-[40px] text-[10px] @md:text-xs font-semibold uppercase tracking-[0.16em] pb-2 border-b-2 transition-colors duration-200 cursor-pointer ${
                    isActive
                      ? "text-[var(--brand-text,#171717)] border-[var(--brand-text,#171717)]"
                      : "text-[var(--brand-text-muted,#787574)] border-transparent hover:text-[var(--brand-text,#171717)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {displayedProducts.length === 0 ? (
          <div className="py-12 text-center text-xs uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)]">
            {emptyText}
          </div>
        ) : (
          <div className="flex overflow-x-auto gap-4 @md:gap-6 pb-4 snap-x snap-mandatory">
            {displayedProducts.map((product) => (
              <div
                key={product.id}
                className="w-[172px] @sm:w-[220px] @md:w-[260px] shrink-0 snap-start"
              >
                <GentsProductCard
                  product={product}
                  storeSlug={storeSlug}
                  cardOptions={cardOptions}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId]}
        />
      )}
    </section>
  );
}
