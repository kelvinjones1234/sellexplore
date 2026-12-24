"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { resolveDynamicString, resolveStoreCategories } from "@/src/storefront-core/dynamic-sources";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasIcon,
  OS2CanvasText,
  OS2InlineSettingText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import {
  sanitizeBuilderUrl,
  useOS2Editor,
} from "@/src/storefront-core/os2/editor-context";
import { StorefrontSocialLinks } from "@/src/storefront-core/os2/social-links";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import { openMSales1Compare } from "./compare-events";
import {
  pickMSales1FallbackImage,
  readMSales1PaddingY,
  resolveMSales1Scheme,
} from "./studio-styles";

export function EditorialDuoSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const scheme = resolveMSales1Scheme(settings.colorScheme, colorSchemes);
  const bg = scheme?.background ?? "#FFFFFF";
  const textColor = scheme?.text ?? "var(--brand-text, #000000)";
  const mutedColor = scheme?.isDark
    ? "rgba(255,255,255,0.72)"
    : "var(--brand-text-secondary, #595959)";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const heading = resolveDynamicString(
    typeof settings.heading === "string"
      ? settings.heading
      : "Crafted at the Forefront of Design",
    ctx,
  );
  const subtitle = resolveDynamicString(
    typeof settings.subtitle === "string" ? settings.subtitle : "",
    ctx,
  );

  const headingId = `${sectionId}-heading`;
  const subtitleId = `${sectionId}-subtitle`;

  const cards = [
    {
      key: "card1",
      settingKey: "card1ImageUrl",
      eyebrowKey: "card1Eyebrow",
      titleKey: "card1Title",
      ctaLabelKey: "card1CtaLabel",
      eyebrow: typeof settings.card1Eyebrow === "string" ? settings.card1Eyebrow : "Curated Insight",
      title: typeof settings.card1Title === "string" ? settings.card1Title : "Built Around Real Utility",
      ctaLabel: typeof settings.card1CtaLabel === "string" ? settings.card1CtaLabel : "Learn More",
      ctaHref:
        typeof settings.card1CtaHref === "string" && settings.card1CtaHref.trim()
          ? sanitizeBuilderUrl(settings.card1CtaHref) || "/about"
          : "/about",
      imageUrl: typeof settings.card1ImageUrl === "string" && settings.card1ImageUrl.trim() ? settings.card1ImageUrl.trim() : "/images/lpimg2.webp",
      bgColor: typeof settings.card1BgColor === "string" && settings.card1BgColor.trim() ? settings.card1BgColor.trim() : "#DBE6F0",
    },
    {
      key: "card2",
      settingKey: "card2ImageUrl",
      eyebrowKey: "card2Eyebrow",
      titleKey: "card2Title",
      ctaLabelKey: "card2CtaLabel",
      eyebrow: typeof settings.card2Eyebrow === "string" ? settings.card2Eyebrow : "Design & Craft",
      title: typeof settings.card2Title === "string" ? settings.card2Title : "Precision in Every Detail",
      ctaLabel: typeof settings.card2CtaLabel === "string" ? settings.card2CtaLabel : "Learn More",
      ctaHref:
        typeof settings.card2CtaHref === "string" && settings.card2CtaHref.trim()
          ? sanitizeBuilderUrl(settings.card2CtaHref) || "/categories"
          : "/categories",
      imageUrl: typeof settings.card2ImageUrl === "string" && settings.card2ImageUrl.trim() ? settings.card2ImageUrl.trim() : "/images/lpimg3.webp",
      bgColor: typeof settings.card2BgColor === "string" && settings.card2BgColor.trim() ? settings.card2BgColor.trim() : "#D8E4EE",
    },
  ];

  return (
    <section
      className={`w-full px-4 @md:px-6 ${readMSales1PaddingY(settings.paddingY, "py-14 @md:py-20")}`}
      style={{ backgroundColor: bg, color: textColor }}
    >
      <div
        className="mx-auto"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="mx-auto mb-10 @md:mb-12 max-w-[680px] text-center">
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Heading"
            defaultText={heading}
            className="text-[28px] @sm:text-[36px] @md:text-[40px] font-semibold leading-[1.2] tracking-[-0.02em] text-balance"
            style={{ color: textColor }}
          />
          {subtitle ? (
            <OS2CanvasText
              id={subtitleId}
              canvas={canvas}
              as="p"
              label="Subtitle"
              defaultText={subtitle}
              className="mt-3.5 text-[15px] @sm:text-[16px] leading-[1.55]"
              style={{ color: mutedColor }}
            />
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          {cards.map((card) => (
            <article
              key={card.key}
              className="group relative flex min-h-[420px] @md:min-h-[500px] flex-col justify-between overflow-hidden rounded-[4px] outline outline-1 outline-black/10"
              style={{ backgroundColor: card.bgColor }}
            >
              <div className="absolute inset-0">
                <OS2EditableImage
                  scope={scope}
                  sectionId={sectionId}
                  settingKey={card.settingKey}
                  label={`${card.title} Image`}
                  defaultUrl={card.imageUrl}
                  src={card.imageUrl}
                  alt={card.title}
                  className="block h-full w-full"
                  imgClassName="h-full w-full object-cover opacity-85 transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.42) 45%, rgba(0,0,0,0.08) 100%)",
                  }}
                />
              </div>

              <div className="relative z-10 px-7 pt-9 @sm:pt-10 text-center">
                <p className="text-[13px] @sm:text-[14px] text-[#303233]">
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    settingKey={card.eyebrowKey}
                    value={card.eyebrow}
                    fallback="Curated Insight"
                    label="Card Eyebrow"
                  />
                </p>
                <h3 className="mx-auto mt-1.5 max-w-md text-[24px] @sm:text-[28px] font-medium leading-[1.25] tracking-[-0.02em] text-[#000000]">
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    settingKey={card.titleKey}
                    value={card.title}
                    fallback="Card Title"
                    label="Card Title"
                  />
                </h3>
                <Link
                  href={resolveHref(card.ctaHref)}
                  draggable={isEditMode ? false : undefined}
                  onClick={(e) => {
                    if (isDesignMode) {
                      e.preventDefault();
                      if (!linksDisabled) onNavigateInEditor?.(card.ctaHref);
                    }
                  }}
                  className="mt-3 inline-flex min-h-[36px] items-center gap-0.5 text-[14px] font-medium text-[#303233] transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
                >
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    settingKey={card.ctaLabelKey}
                    value={card.ctaLabel}
                    fallback="Learn More"
                    label="Card CTA Label"
                  />
                  <span aria-hidden="true">&rsaquo;</span>
                </Link>
              </div>
            </article>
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

export function FieldsShowcaseSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  canvas,
  storeData,
  catalog,
  storeSlug,
  colorSchemes,
  routeEntity,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const scheme = resolveMSales1Scheme(settings.colorScheme, colorSchemes);
  const bg = scheme?.background ?? "#FFFFFF";
  const textColor = scheme?.text ?? "var(--brand-text, #000000)";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const heading = resolveDynamicString(
    typeof settings.heading === "string"
      ? settings.heading
      : "Explore {{ store.name }} Collections",
    ctx,
  );
  const useLiveCategories = settings.useLiveCategories !== false;
  const limit =
    typeof settings.limit === "number" && Number.isFinite(settings.limit)
      ? Math.min(6, Math.max(3, settings.limit))
      : 3;
  const defaultCtaLabel =
    typeof settings.ctaLabel === "string" && settings.ctaLabel.trim()
      ? settings.ctaLabel.trim()
      : "Learn More";

  const liveCategories = useMemo(
    () =>
      useLiveCategories
        ? resolveStoreCategories(catalog, false).slice(0, limit)
        : [],
    [useLiveCategories, catalog, limit],
  );

  const items = useMemo(() => {
    if (liveCategories.length > 0) {
      return liveCategories.map((cat, idx) => ({
        key: cat.id,
        blockId: undefined as string | undefined,
        title: cat.name,
        description:
          cat.description ||
          `Browse curated items in ${cat.name}.`,
        ctaLabel: defaultCtaLabel,
        href: `/categories/${cat.slug}`,
        imageUrl: cat.image || pickMSales1FallbackImage(idx + 3),
      }));
    }

    const activeBlocks = blockOrder
      .map((id) => ({ id, block: blocks[id] }))
      .filter((entry) => entry.block && !entry.block.disabled)
      .slice(0, limit);

    return activeBlocks.map((entry, idx) => {
      const s = entry.block.settings;
      return {
        key: entry.id,
        blockId: entry.id as string | undefined,
        title: typeof s.title === "string" ? s.title : "Collection",
        description: typeof s.description === "string" ? s.description : "",
        ctaLabel:
          typeof s.ctaLabel === "string" && s.ctaLabel.trim()
            ? s.ctaLabel.trim()
            : defaultCtaLabel,
        href:
          typeof s.href === "string" && s.href.trim()
            ? s.href.trim()
            : "/categories",
        imageUrl:
          typeof s.imageUrl === "string" && s.imageUrl.trim()
            ? s.imageUrl.trim()
            : pickMSales1FallbackImage(idx + (isPreview ? 3 : 0)),
      };
    });
  }, [liveCategories, blockOrder, blocks, limit, defaultCtaLabel, isPreview]);

  const headingId = `${sectionId}-heading`;

  return (
    <section
      className={`w-full px-4 @md:px-6 ${readMSales1PaddingY(settings.paddingY, "pb-16 @md:pb-20 pt-8")}`}
      style={{ backgroundColor: bg, color: textColor }}
    >
      <div
        className="mx-auto"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <OS2CanvasText
          id={headingId}
          canvas={canvas}
          as="h2"
          label="Heading"
          defaultText={heading}
          className="mb-10 @md:mb-12 text-center text-[28px] @sm:text-[36px] @md:text-[40px] font-semibold leading-[1.2] tracking-[-0.02em] text-balance"
          style={{ color: textColor }}
        />

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-3">
          {items.map((item) => {
            const safeItemHref = sanitizeBuilderUrl(item.href) || "/categories";
            const cardClass =
              "group relative flex h-[380px] @md:h-[460px] flex-col overflow-hidden rounded-[4px] bg-[#3A5C96] outline outline-1 outline-black/10";
            const cardInner = (
              <>
                {item.blockId ? (
                  <OS2EditableImage
                    scope={scope}
                    sectionId={sectionId}
                    blockId={item.blockId}
                    settingKey="imageUrl"
                    label={`${item.title} Image`}
                    defaultUrl="/image6.jpg"
                    src={item.imageUrl}
                    alt={item.title}
                    className="absolute inset-0 block h-full w-full"
                    imgClassName="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                ) : (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-black/35 transition-colors duration-300 group-hover:bg-black/45"
                />
                <div className="relative z-10 px-6 pt-10 text-center text-white">
                  <h3 className="text-[24px] @sm:text-[28px] font-semibold tracking-[-0.02em] leading-tight">
                    {item.blockId ? (
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        blockId={item.blockId}
                        settingKey="title"
                        value={item.title}
                        fallback="Collection"
                        label="Collection Title"
                      />
                    ) : (
                      item.title
                    )}
                  </h3>
                  {item.description ? (
                    <p className="mt-2 text-[14px] leading-[1.5] text-white/90">
                      {item.blockId ? (
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          blockId={item.blockId}
                          settingKey="description"
                          value={item.description}
                          fallback="Thoughtfully curated pieces."
                          singleLine={false}
                          label="Collection Description"
                        />
                      ) : (
                        item.description
                      )}
                    </p>
                  ) : null}
                  <span className="mt-4 inline-flex items-center gap-0.5 text-[14px] font-medium">
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={item.blockId}
                      settingKey="ctaLabel"
                      value={item.ctaLabel}
                      fallback="Learn More"
                      label="Collection Link Label"
                    />
                    <span aria-hidden="true">&rsaquo;</span>
                  </span>
                </div>
              </>
            );

            if (isEditMode) {
              return (
                <div key={item.key} className={cardClass}>
                  {cardInner}
                </div>
              );
            }

            return (
              <Link
                key={item.key}
                href={resolveHref(safeItemHref)}
                onClick={(e) => {
                  if (isDesignMode) {
                    e.preventDefault();
                    if (!linksDisabled) onNavigateInEditor?.(safeItemHref);
                  }
                }}
                className={cardClass}
              >
                {cardInner}
              </Link>
            );
          })}
        </div>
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

export function UtilityStripSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  canvas,
  storeSlug,
  colorSchemes,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const scheme = resolveMSales1Scheme(settings.colorScheme, colorSchemes);
  const bg =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background ?? "#F7F8F9";
  const textColor = scheme?.text ?? "var(--brand-text, #000000)";
  const mutedColor = scheme?.isDark
    ? "rgba(255,255,255,0.7)"
    : "var(--brand-text-secondary, #595959)";

  const items = blockOrder
    .map((id) => ({ id, block: blocks[id] }))
    .filter((entry) => entry.block && !entry.block.disabled);

  if (items.length === 0) return null;

  const colsClass =
    items.length === 1
      ? "@md:grid-cols-1 max-w-md mx-auto"
      : items.length === 2
        ? "@md:grid-cols-2"
        : items.length === 3
          ? "@md:grid-cols-3"
          : "@md:grid-cols-4";

  return (
    <section
      className={`w-full border-t border-[var(--brand-border,#EDEDED)] px-6 ${readMSales1PaddingY(settings.paddingY, "py-14 @md:py-16")}`}
      style={{ backgroundColor: bg, color: textColor }}
    >
      <div
        className={`mx-auto grid grid-cols-1 gap-10 @md:gap-12 text-center ${colsClass}`}
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {items.map((entry) => {
          const s = entry.block.settings;
          const iconName =
            typeof s.iconName === "string" && s.iconName.trim()
              ? s.iconName.trim()
              : "shopping-bag";
          const title = typeof s.title === "string" ? s.title : "Store Info";
          const description =
            typeof s.description === "string" ? s.description.trim() : "";
          const ctaLabel =
            typeof s.ctaLabel === "string" ? s.ctaLabel.trim() : "Learn More";
          const ctaHref =
            typeof s.ctaHref === "string" && s.ctaHref.trim()
              ? sanitizeBuilderUrl(s.ctaHref) || "/categories"
              : "/categories";
          const iconId = `${sectionId}-${entry.id}-icon`;

          return (
            <div key={entry.id} className="flex flex-col items-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center text-[var(--brand-text-muted,#6C7073)]">
                <OS2CanvasIcon
                  id={iconId}
                  canvas={canvas}
                  label={`${title} Icon`}
                  defaultIcon={iconName}
                  defaultSize={36}
                  defaultColor={scheme?.isDark ? "#FFFFFF" : "#6C7073"}
                  resizable={false}
                  movable={false}
                />
              </div>
              <h3 className="text-[22px] @sm:text-[24px] font-semibold tracking-[-0.02em]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  blockId={entry.id}
                  settingKey="title"
                  value={title}
                  fallback="Store Info"
                  label="Utility Title"
                />
              </h3>
              {description ? (
                <p
                  className="mt-1.5 max-w-xs text-[13px] leading-[1.55]"
                  style={{ color: mutedColor }}
                >
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    blockId={entry.id}
                    settingKey="description"
                    value={description}
                    fallback=""
                    singleLine={false}
                    label="Utility Description"
                  />
                </p>
              ) : null}
              {ctaLabel ? (
                <Link
                  href={resolveHref(ctaHref)}
                  draggable={isEditMode ? false : undefined}
                  onClick={(e) => {
                    if (isDesignMode) {
                      e.preventDefault();
                      if (!linksDisabled) onNavigateInEditor?.(ctaHref);
                    }
                  }}
                  className="mt-2.5 inline-flex min-h-[36px] items-center gap-0.5 text-[14px] font-medium transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
                >
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    blockId={entry.id}
                    settingKey="ctaLabel"
                    value={ctaLabel}
                    fallback="Learn More"
                    label="Utility Link Label"
                  />
                  <span aria-hidden="true">&rsaquo;</span>
                </Link>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function RichTextSection({
  sectionId,
  settings,
  canvas,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme = resolveMSales1Scheme(settings.colorScheme, colorSchemes);
  const bg = scheme?.background ?? "#FFFFFF";
  const textColor = scheme?.text ?? "var(--brand-text, #000000)";
  const mutedColor = scheme?.isDark
    ? "rgba(255,255,255,0.75)"
    : "var(--brand-text-secondary, #595959)";
  const alignment =
    settings.alignment === "left"
      ? "items-start text-left"
      : settings.alignment === "right"
        ? "items-end text-right"
        : "items-center text-center";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const heading = resolveDynamicString(
    typeof settings.heading === "string" ? settings.heading : "",
    ctx,
  );
  const body = resolveDynamicString(
    typeof settings.body === "string" ? settings.body : "",
    ctx,
  );
  const ctaLabel =
    typeof settings.ctaLabel === "string" ? settings.ctaLabel.trim() : "";
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref.trim()
      ? sanitizeBuilderUrl(settings.ctaHref) || "/categories"
      : "/categories";

  const headingId = `${sectionId}-heading`;
  const bodyId = `${sectionId}-body`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full px-6 ${readMSales1PaddingY(settings.paddingY, "py-14 @md:py-20")}`}
      style={{ backgroundColor: bg, color: textColor }}
    >
      <div
        className={`mx-auto flex max-w-[760px] flex-col ${alignment}`}
      >
        {heading ? (
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Heading"
            defaultText={heading}
            className="text-[28px] @sm:text-[36px] font-semibold leading-[1.2] tracking-[-0.02em] text-balance"
            style={{ color: textColor }}
          />
        ) : null}
        {body ? (
          <OS2CanvasText
            id={bodyId}
            canvas={canvas}
            as="p"
            label="Body Copy"
            defaultText={body}
            className="mt-4 text-[15px] leading-[1.7]"
            style={{ color: mutedColor }}
          />
        ) : null}
        {ctaLabel ? (
          <div className="mt-7">
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              label="Action Button"
              defaultText={ctaLabel}
              defaultHref={ctaHref}
              storeSlug={storeSlug}
              className="inline-flex min-h-[42px] items-center justify-center rounded-full px-7 py-2.5 text-[14px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
              style={{
                backgroundColor: "var(--brand-primary, #0070D5)",
                color: "var(--brand-on-primary, #FFFFFF)",
              }}
            />
          </div>
        ) : null}
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId, bodyId, ctaId]}
        />
      )}
    </section>
  );
}

export function FooterColumnsSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  canvas,
  storeData,
  catalog,
  storeSlug,
  navigation,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const {
    isDesignMode,
    linksDisabled = true,
    onNavigateInEditor,
    onUpdateNavItem,
  } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const checkout = useOptionalStorefrontCheckout();
  const [showScrollTop, setShowScrollTop] = useState(false);

  const bg =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "#272727";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : "#FFFFFF";
  const showContact = settings.showContact !== false;
  const showCompareLink = settings.showCompareLink !== false;
  const showScrollTopSetting = settings.showScrollTop !== false;

  const storeName =
    typeof storeData.store_name === "string" && storeData.store_name.trim()
      ? storeData.store_name.trim()
      : "Store";
  const brandName =
    typeof settings.brandName === "string" && settings.brandName.trim()
      ? settings.brandName.trim()
      : storeName;
  const tagline =
    typeof settings.tagline === "string" && settings.tagline.trim()
      ? settings.tagline.trim()
      : typeof storeData.description === "string" && storeData.description.trim()
        ? storeData.description.trim()
        : `Curated products and direct checkout from ${storeName}.`;

  const categoriesHeading =
    typeof settings.categoriesHeading === "string" &&
    settings.categoriesHeading.trim()
      ? settings.categoriesHeading.trim()
      : "Categories";
  const viewAllLabel =
    typeof settings.viewAllLabel === "string" && settings.viewAllLabel.trim()
      ? settings.viewAllLabel.trim()
      : "View All Products";
  const viewAllHref =
    typeof settings.viewAllHref === "string" && settings.viewAllHref.trim()
      ? sanitizeBuilderUrl(settings.viewAllHref) || "/categories"
      : "/categories";
  const exploreHeading =
    typeof settings.exploreHeading === "string" && settings.exploreHeading.trim()
      ? settings.exploreHeading.trim()
      : "Explore";
  const compareLinkLabel =
    typeof settings.compareLinkLabel === "string" &&
    settings.compareLinkLabel.trim()
      ? settings.compareLinkLabel.trim()
      : "Compare Products";
  const supportHeading =
    typeof settings.supportHeading === "string" && settings.supportHeading.trim()
      ? settings.supportHeading.trim()
      : "Support";
  const bagLinkLabel =
    typeof settings.bagLinkLabel === "string" && settings.bagLinkLabel.trim()
      ? settings.bagLinkLabel.trim()
      : "Shopping Bag";
  const rawAboutLinkLabel =
    typeof settings.aboutLinkLabel === "string" && settings.aboutLinkLabel.trim()
      ? settings.aboutLinkLabel.trim()
      : `About ${storeName}`;
  const aboutLinkLabel = resolveDynamicString(rawAboutLinkLabel, {
    storeName,
  });
  const aboutLinkHref =
    typeof settings.aboutLinkHref === "string" && settings.aboutLinkHref.trim()
      ? sanitizeBuilderUrl(settings.aboutLinkHref) || "/about"
      : "/about";

  const contactEmail =
    typeof settings.contactEmail === "string" && settings.contactEmail.trim()
      ? settings.contactEmail.trim()
      : typeof storeData.contactEmail === "string"
        ? storeData.contactEmail.trim()
        : "";
  const contactPhone =
    typeof settings.contactPhone === "string" && settings.contactPhone.trim()
      ? settings.contactPhone.trim()
      : typeof storeData.phone === "string"
        ? storeData.phone.trim()
        : "";
  const contactAddress =
    typeof settings.contactAddress === "string" && settings.contactAddress.trim()
      ? settings.contactAddress.trim()
      : typeof storeData.address === "string"
        ? storeData.address.trim()
        : "";
  const whatsappLabel =
    typeof settings.whatsappLabel === "string" ? settings.whatsappLabel.trim() : "";
  const whatsappHref =
    typeof settings.whatsappHref === "string"
      ? sanitizeBuilderUrl(settings.whatsappHref)
      : "";

  const copyrightText =
    typeof settings.copyrightText === "string" && settings.copyrightText.trim()
      ? settings.copyrightText.trim()
      : `Copyright © ${new Date().getFullYear()} ${storeName}. All Rights Reserved.`;

  const categories = useMemo(
    () => resolveStoreCategories(catalog, isPreview || isDesignMode).slice(0, 5),
    [catalog, isPreview, isDesignMode],
  );

  const navLinks = useMemo(() => {
    if (Array.isArray(navigation) && navigation.length > 0) {
      return navigation.slice(0, 5);
    }
    return [
      { label: "Home", href: "/" },
      { label: "All Products", href: "/categories" },
      { label: "About", href: "/about" },
    ];
  }, [navigation]);

  const customLinkBlocks = useMemo(
    () =>
      blockOrder
        .map((id) => ({ id, block: blocks[id] }))
        .filter((entry) => entry.block && !entry.block.disabled && entry.block.type === "link")
        .map((entry) => {
          const s = entry.block.settings;
          const col =
            s.column === "support" || s.column === "legal" ? s.column : "explore";
          return {
            id: entry.id,
            column: col,
            label:
              typeof s.label === "string" && s.label.trim()
                ? s.label.trim()
                : "Footer Link",
            href:
              typeof s.href === "string" && s.href.trim()
                ? sanitizeBuilderUrl(s.href) || "/"
                : "/",
          };
        }),
    [blockOrder, blocks],
  );

  const exploreCustomLinks = customLinkBlocks.filter((l) => l.column === "explore");
  const supportCustomLinks = customLinkBlocks.filter((l) => l.column === "support");
  const legalCustomLinks = customLinkBlocks.filter((l) => l.column === "legal");

  useEffect(() => {
    if (isDesignMode || !showScrollTopSetting) return undefined;
    const onScroll = () => setShowScrollTop(window.scrollY >= 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isDesignMode, showScrollTopSetting]);

  const brandId = `${sectionId}-brand`;
  const taglineId = `${sectionId}-tagline`;
  const footerLinkClass =
    "text-[#B5B8BC] transition-colors duration-150 hover:text-white";

  const handleFooterNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (isDesignMode) {
      e.preventDefault();
      if (!linksDisabled) onNavigateInEditor?.(href);
    }
  };

  return (
    <>
      <footer
        className="w-full px-6 pb-9 pt-14"
        style={{ backgroundColor: bg, color: "#9BA0A6" }}
      >
        <div
          className="mx-auto"
          style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
        >
          <div className="grid grid-cols-1 gap-8 pb-12 @sm:grid-cols-2 @lg:grid-cols-4">
            {/* Brand Summary */}
            <div>
              <OS2CanvasText
                id={brandId}
                canvas={canvas}
                as="h3"
                label="Brand Name"
                defaultText={brandName}
                className="mb-3 text-[15px] font-semibold tracking-[-0.01em]"
                style={{ color: textColor }}
              />
              <OS2CanvasText
                id={taglineId}
                canvas={canvas}
                as="p"
                label="Brand Tagline"
                defaultText={tagline}
                className="text-[12px] leading-[1.65] text-[#B5B8BC]"
              />
              <div className="mt-4">
                <StorefrontSocialLinks
                  settings={settings}
                  storeData={storeData}
                  isDesignMode={isEditMode}
                  className="flex flex-wrap items-center gap-1.5"
                  iconClassName="h-[18px] w-[18px]"
                  linkClassName="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#B5B8BC] transition-[color,background-color,transform] duration-150 hover:bg-[#3A3D42] hover:text-white active:scale-[0.96]"
                />
              </div>
            </div>

            {/* Categories */}
            <div>
              <h4
                className="mb-3.5 text-[14px] font-semibold"
                style={{ color: textColor }}
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="categoriesHeading"
                  value={categoriesHeading}
                  fallback="Categories"
                  label="Categories Heading"
                />
              </h4>
              <ul className="space-y-2.5 text-[12px]">
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      href={resolveHref(`/categories/${cat.slug}`)}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) =>
                        handleFooterNavClick(e, `/categories/${cat.slug}`)
                      }
                      className={footerLinkClass}
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={resolveHref(viewAllHref)}
                    draggable={isEditMode ? false : undefined}
                    onClick={(e) => handleFooterNavClick(e, viewAllHref)}
                    className={footerLinkClass}
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="viewAllLabel"
                      value={viewAllLabel}
                      fallback="View All Products"
                      label="View All Link"
                    />
                  </Link>
                </li>
              </ul>
            </div>

            {/* Explore */}
            <div>
              <h4
                className="mb-3.5 text-[14px] font-semibold"
                style={{ color: textColor }}
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="exploreHeading"
                  value={exploreHeading}
                  fallback="Explore"
                  label="Explore Heading"
                />
              </h4>
              <ul className="space-y-2.5 text-[12px]">
                {navLinks.map((item, idx) => {
                  const safeNavHref = sanitizeBuilderUrl(item.href) || "/";
                  return (
                    <li key={`${item.href}-${idx}`}>
                      <Link
                        href={resolveHref(safeNavHref)}
                        draggable={isEditMode ? false : undefined}
                        onClick={(e) => handleFooterNavClick(e, safeNavHref)}
                        className={footerLinkClass}
                      >
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          settingKey={`footer-nav-${idx}`}
                          value={item.label}
                          fallback="Link"
                          label="Explore Link"
                          onCommit={(next) =>
                            onUpdateNavItem?.(idx, { label: next })
                          }
                        />
                      </Link>
                    </li>
                  );
                })}
                {exploreCustomLinks.map((link) => (
                  <li key={link.id}>
                    <Link
                      href={resolveHref(link.href)}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => handleFooterNavClick(e, link.href)}
                      className={footerLinkClass}
                    >
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        blockId={link.id}
                        settingKey="label"
                        value={link.label}
                        fallback="Footer Link"
                        label="Footer Link"
                      />
                    </Link>
                  </li>
                ))}
                {showCompareLink ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isEditMode) openMSales1Compare(storeSlug);
                      }}
                      className={`${footerLinkClass} cursor-pointer`}
                    >
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="compareLinkLabel"
                        value={compareLinkLabel}
                        fallback="Compare Products"
                        label="Compare Link Label"
                      />
                    </button>
                  </li>
                ) : null}
              </ul>
            </div>

            {/* Support / Contact */}
            <div>
              <h4
                className="mb-3.5 text-[14px] font-semibold"
                style={{ color: textColor }}
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="supportHeading"
                  value={supportHeading}
                  fallback="Support"
                  label="Support Heading"
                />
              </h4>
              <ul className="space-y-2.5 text-[12px]">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isDesignMode) checkout?.openCart();
                    }}
                    className={`${footerLinkClass} cursor-pointer`}
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="bagLinkLabel"
                      value={bagLinkLabel}
                      fallback="Shopping Bag"
                      label="Shopping Bag Link"
                    />
                  </button>
                </li>
                <li>
                  <Link
                    href={resolveHref(aboutLinkHref)}
                    draggable={isEditMode ? false : undefined}
                    onClick={(e) => handleFooterNavClick(e, aboutLinkHref)}
                    className={footerLinkClass}
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="aboutLinkLabel"
                      value={aboutLinkLabel}
                      fallback={`About ${storeName}`}
                      label="About Link Label"
                    />
                  </Link>
                </li>
                {supportCustomLinks.map((link) => (
                  <li key={link.id}>
                    <Link
                      href={resolveHref(link.href)}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => handleFooterNavClick(e, link.href)}
                      className={footerLinkClass}
                    >
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        blockId={link.id}
                        settingKey="label"
                        value={link.label}
                        fallback="Support Link"
                        label="Support Link"
                      />
                    </Link>
                  </li>
                ))}
                {showContact && contactEmail ? (
                  <li>
                    <a
                      href={`mailto:${contactEmail}`}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => {
                        if (isDesignMode) e.preventDefault();
                      }}
                      className={footerLinkClass}
                    >
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="contactEmail"
                        value={contactEmail}
                        fallback={contactEmail}
                        label="Contact Email"
                      />
                    </a>
                  </li>
                ) : null}
                {showContact && contactPhone ? (
                  <li>
                    <a
                      href={`tel:${contactPhone}`}
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => {
                        if (isDesignMode) e.preventDefault();
                      }}
                      className={`${footerLinkClass} tabular-nums`}
                    >
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="contactPhone"
                        value={contactPhone}
                        fallback={contactPhone}
                        label="Contact Phone"
                      />
                    </a>
                  </li>
                ) : null}
                {showContact && contactAddress ? (
                  <li className="text-[#B5B8BC] leading-[1.5]">
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="contactAddress"
                      value={contactAddress}
                      fallback={contactAddress}
                      singleLine={false}
                      label="Contact Address"
                    />
                  </li>
                ) : null}
                {whatsappLabel && whatsappHref ? (
                  <li>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      draggable={isEditMode ? false : undefined}
                      onClick={(e) => {
                        if (isDesignMode) e.preventDefault();
                      }}
                      className={footerLinkClass}
                    >
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="whatsappLabel"
                        value={whatsappLabel}
                        fallback="Chat on WhatsApp"
                        label="WhatsApp Link Label"
                      />
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-x-6 gap-y-2 border-t border-[#3A3D42] pt-7 text-center text-[12px] text-[#9BA0A6] @sm:flex-row @sm:flex-wrap">
            <span>
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="copyrightText"
                value={copyrightText}
                fallback={copyrightText}
                label="Copyright Text"
              />
            </span>
            {legalCustomLinks.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
                {legalCustomLinks.map((link) => (
                  <Link
                    key={link.id}
                    href={resolveHref(link.href)}
                    draggable={isEditMode ? false : undefined}
                    onClick={(e) => handleFooterNavClick(e, link.href)}
                    className={footerLinkClass}
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={link.id}
                      settingKey="label"
                      value={link.label}
                      fallback="Policy Link"
                      label="Legal Link"
                    />
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </footer>

      {!isDesignMode && showScrollTopSetting && showScrollTop ? (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className="fixed bottom-6 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--brand-border,#EDEDED)] bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#303233)] shadow-[0_8px_16px_rgba(0,0,0,0.12)] transition-[color,transform] duration-150 hover:text-[var(--brand-primary,#0070D5)] active:scale-[0.96] cursor-pointer"
        >
          <ChevronDownIcon className="h-5 w-5 rotate-180" />
        </button>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[brandId, taglineId]}
        />
      )}
    </>
  );
}
