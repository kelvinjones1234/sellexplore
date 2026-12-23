"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { mapProduct } from "@/src/storefront-core/catalog";
import { resolveCollectionSource } from "@/src/storefront-core/dynamic-sources";
import {
  MobileLayoutStyles,
  normalizeBackgroundAnimation,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import {
  canvasToLayoutShape,
  OS2CanvasIcon,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { CardItem } from "@/src/storefront-core/storefront.types";
import type {
  OS2CanvasLayoutOverlay,
  OS2Scope,
  OS2SectionRenderProps,
} from "@/src/templates/os2.types";

const DEFAULT_ALL_ITEMS: CardItem = {
  title: "All Items",
  count: "124 Items Available",
  image:
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
  href: "/categories",
};

const DEFAULT_FEATURED: CardItem = {
  title: "Featured",
  count: "12 Items Available",
  image:
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80",
  href: "/categories/featured",
};

const DEFAULT_RECENT: CardItem = {
  title: "Recent",
  count: "24 Items Available",
  image:
    "https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=800&q=80",
  href: "/categories/new-arrivals",
};

function BentoCard({
  id,
  scope,
  parentSectionId,
  item,
  canvas,
  storeSlug,
  isMedium,
  isLarge,
}: {
  id: string;
  scope: OS2Scope;
  parentSectionId: string;
  item: CardItem;
  canvas?: OS2CanvasLayoutOverlay;
  storeSlug: string;
  isMedium?: boolean;
  isLarge?: boolean;
}) {
  const editor = useOS2Editor();
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const isDesignMode = editor.isDesignMode;

  const cardProps = (
    isDesignMode
      ? editor.activeSectionProps?.[id]
      : canvas?.subSections?.[id]
  ) ?? {};

  const isSelected =
    isDesignMode && editor.selectedSubSectionId === id;
  const invScale =
    1 / Math.max(0.3, Math.min(2, editor.canvasVisualScale || 1));

  const sizeClasses = isLarge
    ? {
        wrapper: "h-64 @md:h-80 @lg:h-full",
        iconPos: "top-3 right-3 @lg:top-6 @lg:right-6",
        iconDefaultSize: 22,
        iconDefaultPadding: 14,
        iconLabel: "All Card Icon",
        badgeLabel: "All Items Card",
        padding: "p-4 @md:p-6 @lg:p-10",
        title: "text-2xl @md:text-3xl @lg:text-5xl",
        count: "text-[10px] @lg:text-sm",
      }
    : isMedium
      ? {
          wrapper: "h-52 @md:h-60 @lg:h-[calc(50%-0.75rem)] @lg:min-h-[288px]",
          iconPos: "top-3 right-3 @lg:top-4 @lg:right-4",
          iconDefaultSize: 18,
          iconDefaultPadding: 11,
          iconLabel: id.endsWith("featured")
            ? "Featured Card Icon"
            : "Recent Card Icon",
          badgeLabel: id.endsWith("featured") ? "Featured Card" : "Recent Card",
          padding: "p-4 @lg:p-6",
          title: "text-lg @lg:text-2xl",
          count: "text-[10px] @lg:text-xs",
        }
      : {
          wrapper: "h-52 @md:h-60",
          iconPos: "top-3 right-3",
          iconDefaultSize: 16,
          iconDefaultPadding: 10,
          iconLabel: "Card Icon",
          badgeLabel: "Card",
          padding: "p-4",
          title: "text-lg",
          count: "text-[10px]",
        };

  const imageUrl =
    item.image ||
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80";

  const images =
    Array.isArray(cardProps.backgroundImages) &&
    cardProps.backgroundImages.length > 0
      ? (cardProps.backgroundImages as string[])
      : typeof cardProps.backgroundImage === "string" &&
          cardProps.backgroundImage
        ? [cardProps.backgroundImage]
        : [imageUrl];

  const animationStyle = normalizeBackgroundAnimation(
    cardProps.backgroundAnimation,
    "crossfade",
  );
  const cardOverlay = extractOverlayProps(cardProps, {
    defaultStyle: "scrim",
    defaultOpacity: 85,
    defaultDirection: "to-t",
    defaultHoverEffect: "lighten",
  });
  const targetHref = resolveStoreHref(
    (typeof cardProps.href === "string" && cardProps.href) ||
      item.href ||
      "/categories",
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const safeIndex = images.length > 0 ? currentIndex % images.length : 0;

  const { isActiveImageTarget, openImageEditor } = useOS2ImageEditTrigger({
    scope,
    sectionId: parentSectionId,
    subSectionId: id,
    settingKey: "backgroundImages",
    label: sizeClasses.badgeLabel,
    mode: "multi",
    maxImages: 3,
    allowAnimation: true,
    fallbackUrl: imageUrl,
  });

  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(
      () => setCurrentIndex((prev) => (prev + 1) % images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  const cardInner = (
    <div className={`relative ${sizeClasses.wrapper} w-full`}>
      <div className="absolute inset-0 rounded-[var(--radius-storefront,24px)] overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-black pointer-events-none">
          {images.map((img, idx) => {
            const isActive = idx === safeIndex;
            const isKenBurns = animationStyle === "ken-burns";
            const isAnimated = images.length > 1 || isKenBurns;

            let imgClass = "absolute inset-0 w-full h-full object-cover ";
            const inlineStyle: React.CSSProperties = { zIndex: isActive ? 1 : 0 };

            if (isAnimated) {
              inlineStyle.opacity = isActive ? 1 : 0;
              if (isKenBurns) {
                inlineStyle.transform = isActive ? "scale(1.1)" : "scale(1)";
                inlineStyle.transition =
                  "opacity 1s ease-in-out, transform 6s ease-out";
              } else {
                inlineStyle.transition = "opacity 1s ease-in-out";
              }
            } else {
              imgClass += `transition-transform duration-1000 ease-out ${
                !isSelected ? "group-hover:scale-110" : ""
              }`;
            }

            return (
              <img
                key={`${img}-${idx}`}
                src={img}
                alt={`${item.title} - ${idx + 1}`}
                loading={isDesignMode ? "lazy" : undefined}
                decoding="async"
                className={imgClass}
                style={inlineStyle}
              />
            );
          })}
        </div>

        {renderOverlay(cardOverlay, {
          brandColor: "var(--color-brand-primary, #BC5633)",
        })}
      </div>

      <div className={`absolute z-20 ${sizeClasses.iconPos}`}>
        <OS2CanvasIcon
          id={`${id}-icon`}
          canvas={canvas}
          defaultIcon="arrow-up-right"
          label={sizeClasses.iconLabel}
          defaultSize={sizeClasses.iconDefaultSize}
          defaultPadding={sizeClasses.iconDefaultPadding}
          defaultBorderRadius="9999px"
          minWidth={24}
          maxWidth={96}
          className="bg-white text-black shadow-lg transition-[background-color,color,transform] duration-500 group-hover:bg-[var(--co-brand,var(--color-brand-primary))] group-hover:text-[var(--co-brand-fg,var(--brand-on-primary,#ffffff))] group-hover:rotate-45"
        />
      </div>

      <div className={`absolute bottom-0 left-0 right-0 z-20 min-w-0 ${sizeClasses.padding}`}>
        <OS2CanvasText
          id={`${id}-count`}
          canvas={canvas}
          as="p"
          defaultText={item.count}
          className={`font-semibold uppercase tracking-[0.2em] mb-2 tabular-nums ${sizeClasses.count} block`}
          style={{
            display: "block",
            color: "#e5e7eb",
            fontFamily: "var(--font-body, inherit)",
          }}
          defaults={{ fontWeight: "600" }}
          wrapperClassName="mb-2"
          resizable={true}
          minWidth={80}
          maxWidth={300}
        />
        <OS2CanvasText
          id={`${id}-title`}
          canvas={canvas}
          as="h3"
          defaultText={item.title}
          className={`font-semibold leading-[1.1] drop-shadow-md break-words ${sizeClasses.title} block`}
          style={{
            display: "block",
            color: "#ffffff",
            fontFamily: "var(--font-heading, inherit)",
          }}
          defaults={{ fontWeight: "600" }}
          resizable={true}
          minWidth={100}
          maxWidth={400}
        />
        <div className="mt-4 h-[1px] w-0 bg-white opacity-40 transition-[width] duration-700 ease-in-out group-hover:w-full" />
      </div>
    </div>
  );

  if (isDesignMode) {
    return (
      <div className="h-full min-w-0">
        <div
          data-os2-image-trigger="true"
          onClick={(e) => openImageEditor(e, true)}
          className={`group group/os2img relative block h-full min-w-0 overflow-hidden rounded-[var(--radius-storefront,24px)] bg-neutral-100 shadow-sm cursor-pointer transition-[box-shadow] duration-200 ${
            isSelected || isActiveImageTarget
              ? "ring-2 ring-[var(--color-brand-primary)] ring-inset"
              : "hover:ring-2 hover:ring-[var(--color-brand-primary)]"
          }`}
        >
          <OS2ImageEditBadge
            position="top-left"
            label={isSelected || isActiveImageTarget ? `${sizeClasses.badgeLabel}` : "Edit image"}
            hasImage={images.length > 0}
            isActive={isActiveImageTarget}
            visible={isSelected}
            invScale={invScale}
            onClick={(e) => openImageEditor(e, false)}
          />
          {cardInner}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-w-0">
      <Link
        href={targetHref}
        data-layout-node={id}
        className="group relative block h-full min-w-0 rounded-[var(--radius-storefront,24px)] overflow-hidden bg-neutral-100 shadow-sm cursor-pointer transition-[box-shadow] duration-200 hover:ring-2 hover:ring-[var(--color-brand-primary)]"
      >
        {cardInner}
      </Link>
    </div>
  );
}

export function ItemsGroupSection({
  sectionId,
  scope,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const hasProducts = (catalog?.products?.length ?? 0) > 0;
  const useSampleData = isDesignMode
    ? editor.previewDataMode === "sample" || !hasProducts
    : Boolean(isPreview && !hasProducts);

  const allCardId = `${sectionId}-all`;
  const featuredCardId = `${sectionId}-featured`;
  const recentCardId = `${sectionId}-recent`;

  const countSuffix =
    typeof settings.countSuffix === "string" && settings.countSuffix.trim()
      ? settings.countSuffix.trim()
      : "Items Available";
  const formatCountLabel = (count: number) => `${count} ${countSuffix}`;
  const showAllCard = settings.showAllCard !== false;
  const showFeaturedCard = settings.showFeaturedCard !== false;
  const showRecentCard = settings.showRecentCard !== false;
  const heightClass =
    settings.height === "compact"
      ? "@lg:h-[480px]"
      : settings.height === "tall"
        ? "@lg:h-[720px]"
        : "@lg:h-[600px]";
  const showRightCol = showFeaturedCard || showRecentCard;
  if (!showAllCard && !showRightCol) return null;

  let resolvedAll: CardItem = DEFAULT_ALL_ITEMS;
  let resolvedFeatured: CardItem = DEFAULT_FEATURED;
  let resolvedRecent: CardItem = DEFAULT_RECENT;

  if (!useSampleData) {
    const allProducts = resolveCollectionSource("all", catalog, {
      usePreviewFallback: false,
    });
    const liveFeatured = (catalog?.featuredProducts ?? []).map(mapProduct);
    const liveRecent = (catalog?.recentProducts ?? []).map(mapProduct);

    const allCount = allProducts.length;
    const featuredCount = liveFeatured.length || Math.min(allCount, 12);
    const recentCount = liveRecent.length || Math.min(allCount, 24);

    resolvedAll = {
      ...DEFAULT_ALL_ITEMS,
      count: formatCountLabel(allCount),
      image: allProducts[0]?.image || DEFAULT_ALL_ITEMS.image,
    };
    resolvedFeatured = {
      ...DEFAULT_FEATURED,
      count: formatCountLabel(featuredCount),
      image:
        liveFeatured[0]?.image ||
        allProducts[1]?.image ||
        allProducts[0]?.image ||
        DEFAULT_FEATURED.image,
    };
    resolvedRecent = {
      ...DEFAULT_RECENT,
      count: formatCountLabel(recentCount),
      image:
        liveRecent[0]?.image ||
        allProducts[2]?.image ||
        allProducts[0]?.image ||
        DEFAULT_RECENT.image,
    };
  }

  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";

  const layout = canvasToLayoutShape(canvas);

  return (
    <div className="w-full" style={{ backgroundColor }}>
      <div
        className={`w-full max-w-[var(--os2-container-max,1200px)] mx-auto px-4 ${paddingYClass(paddingY)}`}
        style={{
          fontFamily: "var(--font-body, inherit)",
        }}
      >
        <div
          className={`grid grid-cols-1 ${
            showAllCard && showRightCol ? "@lg:grid-cols-2" : ""
          } gap-4 @lg:gap-6 ${heightClass}`}
        >
          {showAllCard && (
            <BentoCard
              id={allCardId}
              scope={scope}
              parentSectionId={sectionId}
              item={resolvedAll}
              canvas={canvas}
              storeSlug={storeSlug}
              isLarge
            />
          )}
          {showRightCol && (
            <div
              className={`grid ${
                showFeaturedCard && showRecentCard ? "grid-cols-2" : "grid-cols-1"
              } @lg:flex @lg:flex-col gap-4 @lg:gap-6 h-full`}
            >
              {showFeaturedCard && (
                <BentoCard
                  id={featuredCardId}
                  scope={scope}
                  parentSectionId={sectionId}
                  item={resolvedFeatured}
                  canvas={canvas}
                  storeSlug={storeSlug}
                  isMedium={showRecentCard}
                  isLarge={!showRecentCard}
                />
              )}
              {showRecentCard && (
                <BentoCard
                  id={recentCardId}
                  scope={scope}
                  parentSectionId={sectionId}
                  item={resolvedRecent}
                  canvas={canvas}
                  storeSlug={storeSlug}
                  isMedium={showFeaturedCard}
                  isLarge={!showFeaturedCard}
                />
              )}
            </div>
          )}
        </div>
        {!isDesignMode && (
          <MobileLayoutStyles
            layout={layout}
            ids={[
              allCardId,
              featuredCardId,
              recentCardId,
              `${allCardId}-title`,
              `${allCardId}-count`,
              `${allCardId}-icon`,
              `${featuredCardId}-title`,
              `${featuredCardId}-count`,
              `${featuredCardId}-icon`,
              `${recentCardId}-title`,
              `${recentCardId}-count`,
              `${recentCardId}-icon`,
            ]}
          />
        )}
      </div>
    </div>
  );
}
