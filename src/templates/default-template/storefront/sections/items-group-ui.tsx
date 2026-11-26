"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  resolveTextStyles,
  resolveSpatialStyles,
  normalizeBackgroundAnimation,
  paddingYClass,
  MobileLayoutStyles,
} from "@/src/storefront-core/layout-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import { StorefrontIcon } from "@/src/storefront-core/storefront-icon";
import {
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";
import type { CardItem } from "@/src/storefront-core/storefront.types";

/* =======================
   TYPES & INTERFACES
======================= */
export interface ItemsGroupUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layout?: any;
  storeSlug?: string;
  paddingY?: string;
  backgroundColor?: string;
  allItems?: CardItem;
  featuredItems?: CardItem;
  recentItems?: CardItem;

  titleTextColor?: string;
  titleFontFamily?: string;

  countTextColor?: string;
  countFontFamily?: string;

  accentColor?: string;
}

/* =======================
   DEFAULT MOCK DATA
======================= */
const DEFAULT_ALL_ITEMS: CardItem = {
  title: "All Items",
  count: "124 Items Available",
  image:
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
  href: "/collections/all",
};

const DEFAULT_FEATURED: CardItem = {
  title: "Featured",
  count: "12 Items Available",
  image:
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80",
  href: "/collections/featured",
};

const DEFAULT_RECENT: CardItem = {
  title: "Recent",
  count: "24 Items Available",
  image:
    "https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=800&q=80",
  href: "/collections/recent",
};

export default function ItemsGroupUI({
  layout,
  storeSlug,
  paddingY = "normal",
  backgroundColor,
  allItems = DEFAULT_ALL_ITEMS,
  featuredItems = DEFAULT_FEATURED,
  recentItems = DEFAULT_RECENT,
  titleTextColor,
  titleFontFamily,
  countTextColor,
  countFontFamily,
}: ItemsGroupUIProps) {
  return (
    <div
      className={`w-full max-w-[1200px] mx-auto px-4 ${paddingYClass(paddingY)}`}
      style={{
        fontFamily: "var(--font-body, inherit)",
        backgroundColor: backgroundColor || undefined,
      }}
    >
      {/* Unified Responsive Bento Grid Layout */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-4 @lg:gap-6 @lg:h-[600px]">
        <Card
          item={allItems}
          id="items-group-all"
          isLarge
          layout={layout}
          storeSlug={storeSlug}
          styles={{
            titleTextColor,
            titleFontFamily,
            countTextColor,
            countFontFamily,
          }}
        />
        <div className="grid grid-cols-2 @lg:flex @lg:flex-col gap-4 @lg:gap-6 h-full">
          <Card
            item={featuredItems}
            id="items-group-featured"
            isMedium
            layout={layout}
            storeSlug={storeSlug}
            styles={{
              titleTextColor,
              titleFontFamily,
              countTextColor,
              countFontFamily,
            }}
          />
          <Card
            item={recentItems}
            id="items-group-recent"
            isMedium
            layout={layout}
            storeSlug={storeSlug}
            styles={{
              titleTextColor,
              titleFontFamily,
              countTextColor,
              countFontFamily,
            }}
          />
        </div>
      </div>
      <MobileLayoutStyles
        layout={layout}
        ids={[
          "items-group-all",
          "items-group-featured",
          "items-group-recent",
          "items-group-all-title",
          "items-group-all-count",
          "items-group-all-icon",
          "items-group-featured-title",
          "items-group-featured-count",
          "items-group-featured-icon",
          "items-group-recent-title",
          "items-group-recent-count",
          "items-group-recent-icon",
        ]}
      />
    </div>
  );
}

/* =======================
   SUB-COMPONENT: CARD
======================= */
const Card = ({
  item,
  id,
  layout,
  storeSlug,
  isMedium,
  isLarge,
  styles,
}: {
  item: CardItem;
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layout: any;
  storeSlug?: string;
  isSmall?: boolean;
  isMedium?: boolean;
  isLarge?: boolean;
  styles: {
    titleTextColor?: string;
    titleFontFamily?: string;
    countTextColor?: string;
    countFontFamily?: string;
  };
}) => {
  const sizeClasses = isLarge
    ? {
        wrapper: "h-64 @md:h-80 @lg:h-full",
        iconPos: "top-3 right-3 @lg:top-6 @lg:right-6",
        iconDefaultSize: 22,
        iconDefaultPadding: 14,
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
          padding: "p-4 @lg:p-6",
          title: "text-lg @lg:text-2xl",
          count: "text-[10px] @lg:text-xs",
        }
      : {
          wrapper: "h-52 @md:h-60",
          iconPos: "top-3 right-3",
          iconDefaultSize: 16,
          iconDefaultPadding: 10,
          padding: "p-4",
          title: "text-lg",
          count: "text-[10px]",
        };

  const resolveStoreHref = useStorefrontHref(storeSlug);
  const cardSectionProps = layout?.sectionProps?.[id] || {};
  const imageUrl =
    item.image ||
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80";
  const targetHref = resolveStoreHref(
    cardSectionProps.href || item.href,
    "/categories",
  );

  const images =
    Array.isArray(cardSectionProps.backgroundImages) &&
    cardSectionProps.backgroundImages.length > 0
      ? cardSectionProps.backgroundImages
      : cardSectionProps.backgroundImage
        ? [cardSectionProps.backgroundImage]
        : item.backgroundImages && item.backgroundImages.length > 0
          ? item.backgroundImages
          : [imageUrl];

  const activeOverlayStyle = cardSectionProps.overlayStyle as string | undefined;
  const animationStyle = normalizeBackgroundAnimation(
    cardSectionProps.backgroundAnimation ?? item.backgroundAnimation,
    "crossfade",
  );
  const resolvedCount = useResolvedContent(layout, `${id}-count`, item.count);
  const resolvedTitle = useResolvedContent(layout, `${id}-title`, item.title);

  const { ref: countRef, style: countStyle } = useScaledTextStyle(
    layout,
    `${id}-count`,
    {
      color: styles.countTextColor || "rgba(255, 255, 255, 0.8)",
      fontFamily: styles.countFontFamily || "var(--font-body, inherit)",
      ...resolveTextStyles(
        layout,
        `${id}-count`,
        styles.countTextColor || "rgba(255, 255, 255, 0.8)",
        {
          fontWeight: "bold",
        },
      ),
      ...resolveSpatialStyles(layout, `${id}-count`),
    },
  );
  const { ref: titleRef, style: titleStyle } = useScaledTextStyle(
    layout,
    `${id}-title`,
    {
      color: styles.titleTextColor || "#ffffff",
      fontFamily: styles.titleFontFamily || "var(--font-heading, inherit)",
      ...resolveTextStyles(
        layout,
        `${id}-title`,
        styles.titleTextColor || "#ffffff",
        {
          fontWeight: "bold",
        },
      ),
      ...resolveSpatialStyles(layout, `${id}-title`),
    },
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const safeIndex = images.length > 0 ? currentIndex % images.length : 0;

  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(
      () => setCurrentIndex((prev) => (prev + 1) % images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  return (
    <div className="h-full">
      <Link
        href={targetHref}
        data-layout-node={id}
        className="group relative block h-full rounded-[var(--radius-storefront,24px)] overflow-hidden bg-neutral-100 shadow-sm cursor-pointer transition-[box-shadow] duration-200 hover:ring-2 hover:ring-[var(--color-brand-primary)]"
      >
        <div className={`relative ${sizeClasses.wrapper} w-full`}>
          {/* Images (supports slideshows/ken-burns selected in the builder) */}
          <div className="absolute inset-0 bg-black pointer-events-none">
            {images.map((img: string, idx: number) => {
              const isActive = idx === safeIndex;
              const isKenBurns = animationStyle === "ken-burns";
              const isAnimated = images.length > 1 || isKenBurns;

              let imgClass =
                "absolute inset-0 w-full h-full object-cover transform-gpu ";
              const inlineStyle: React.CSSProperties = {
                zIndex: isActive ? 1 : 0,
              };

              if (isAnimated) {
                inlineStyle.opacity = isActive ? 1 : 0;
                inlineStyle.transform =
                  isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
                inlineStyle.transition = `opacity 1s ease-in-out, transform ${
                  isKenBurns ? "6s ease-out" : "0s"
                }`;
              } else {
                imgClass +=
                  "transition-transform duration-1000 ease-out group-hover:scale-110";
              }

              return (
                <img
                  key={idx}
                  src={img}
                  alt={`${item.title} - ${idx}`}
                  className={imgClass}
                  style={inlineStyle}
                />
              );
            })}
          </div>

          {/* Dynamic overlays + permanent base gradient for text legibility */}
          {activeOverlayStyle
            ? renderOverlay(activeOverlayStyle, {
                accentGradient:
                  "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
                opacity: cardSectionProps?.overlayOpacity,
              })
            : (
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity duration-500 group-hover:opacity-80 z-10 pointer-events-none" />
            )}

          <div className={`absolute z-20 ${sizeClasses.iconPos}`}>
            <StorefrontIcon
              layout={layout}
              id={`${id}-icon`}
              defaults={{
                name: "arrow-up-right",
                size: sizeClasses.iconDefaultSize,
                padding: sizeClasses.iconDefaultPadding,
                borderRadius: "9999px",
              }}
              className="bg-white text-black shadow-lg transition-[background-color,color,transform] duration-500 group-hover:bg-[var(--color-brand-primary)] group-hover:text-white group-hover:rotate-45"
            />
          </div>

          <div
            className={`absolute bottom-0 left-0 right-0 z-20 ${sizeClasses.padding}`}
          >
            <DecoupledNode
              hidden={Boolean(layout?.isHidden?.[`${id}-count`])}
              display="block"
              wrapperClassName="mb-2"
              placeholder={
                <p
                  className={`font-bold uppercase tracking-[0.2em] ${sizeClasses.count} block w-full`}
                  style={{
                    fontFamily: countStyle.fontFamily,
                    fontWeight: countStyle.fontWeight,
                    fontStyle: countStyle.fontStyle,
                    textTransform: countStyle.textTransform,
                    lineHeight: countStyle.lineHeight,
                    letterSpacing: countStyle.letterSpacing,
                    fontSize: countStyle.fontSize,
                  }}
                >
                  {resolvedCount || "\u00A0"}
                </p>
              }
            >
              <p
                data-layout-node={`${id}-count`}
                ref={countRef}
                className={`font-bold uppercase tracking-[0.2em] ${sizeClasses.count} block`}
                style={{
                  ...countStyle,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: countStyle.width ?? "100%",
                  minHeight: countStyle.height,
                  margin: 0,
                }}
              >
                {resolvedCount}
              </p>
            </DecoupledNode>
            <DecoupledNode
              hidden={Boolean(layout?.isHidden?.[`${id}-title`])}
              display="block"
              placeholder={
                <h3
                  className={`font-bold leading-[1.1] drop-shadow-md ${sizeClasses.title} block w-full`}
                  style={{
                    fontFamily: titleStyle.fontFamily,
                    fontWeight: titleStyle.fontWeight,
                    fontStyle: titleStyle.fontStyle,
                    textTransform: titleStyle.textTransform,
                    lineHeight: titleStyle.lineHeight,
                    letterSpacing: titleStyle.letterSpacing,
                    fontSize: titleStyle.fontSize,
                  }}
                >
                  {resolvedTitle || "\u00A0"}
                </h3>
              }
            >
              <h3
                data-layout-node={`${id}-title`}
                ref={titleRef}
                className={`font-bold leading-[1.1] drop-shadow-md ${sizeClasses.title} block`}
                style={{
                  ...titleStyle,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: titleStyle.width ?? "100%",
                  minHeight: titleStyle.height,
                  margin: 0,
                }}
              >
                {resolvedTitle}
              </h3>
            </DecoupledNode>
            <div className="mt-4 h-[1px] w-0 bg-white/40 transition-[width] duration-700 ease-in-out group-hover:w-full" />
          </div>
        </div>
      </Link>
    </div>
  );
};
