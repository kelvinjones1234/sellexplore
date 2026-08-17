"use client";

import React, { useState, useEffect } from "react";
import { ArrowUpRightIcon } from "@/src/components/icons";
import Link from "next/link";
import { resolveTextStyles, resolveSpatialStyles, resolveContent, MobileLayoutStyles } from "../../shared/layoutUtils";
import { useScaledTextStyle } from "../../shared/useScaledTextStyle";
import type { CardItem } from "../../shared/types";

/* =======================
   TYPES & INTERFACES
======================= */
export interface ItemsGroupUIProps {
  layout?: any;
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

// --- Local Overlay Presets (mirrors ItemsGroupCanvas) ---
const OVERLAY_PRESETS = {
  "frosted-glass": (
    <>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[8px] z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 z-10 pointer-events-none" />
    </>
  ),
  "classic-noir": (
    <>
      <div className="absolute inset-0 bg-black/40 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10 pointer-events-none" />
    </>
  ),
  "warm-cinematic": (
    <>
      <div className="absolute inset-0 bg-amber-950/30 mix-blend-multiply z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent z-10 pointer-events-none" />
    </>
  ),
  "accent-glow": (accentGradient: string) => (
    <>
      <div className="absolute inset-0 bg-black/40 z-10 pointer-events-none" />
      <div className={`absolute inset-0 bg-gradient-to-t ${accentGradient} opacity-20 mix-blend-overlay z-10 pointer-events-none`} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 z-10 pointer-events-none" />
    </>
  ),
  subtle: (
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10 pointer-events-none" />
  ),
};

type OverlayType = keyof typeof OVERLAY_PRESETS;

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function ItemsGroupUI({
  layout,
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
      className="w-full max-w-[1200px] mx-auto p-4"
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      {/* Unified Responsive Bento Grid Layout */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 gap-4 @lg:gap-6 @lg:h-[600px]">
        <Card item={allItems} id="items-group-all" isLarge layout={layout} styles={{ titleTextColor, titleFontFamily, countTextColor, countFontFamily }} />
        <div className="grid grid-cols-2 @lg:flex @lg:flex-col gap-4 @lg:gap-6 h-full">
          <Card item={featuredItems} id="items-group-featured" isMedium layout={layout} styles={{ titleTextColor, titleFontFamily, countTextColor, countFontFamily }} />
          <Card item={recentItems} id="items-group-recent" isMedium layout={layout} styles={{ titleTextColor, titleFontFamily, countTextColor, countFontFamily }} />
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
          "items-group-featured-title",
          "items-group-featured-count",
          "items-group-recent-title",
          "items-group-recent-count",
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
  isSmall,
  isMedium,
  isLarge,
  styles,
}: {
  item: CardItem;
  id: string;
  layout: any;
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
        icon: "w-10 h-10 top-3 right-3 @lg:w-16 @lg:h-16 @lg:top-6 @lg:right-6",
        iconSvg: "w-4 h-4 @lg:w-6 @lg:h-6",
        padding: "p-4 @md:p-6 @lg:p-10",
        title: "text-2xl @md:text-3xl @lg:text-5xl",
        count: "text-[10px] @lg:text-sm",
      }
    : isMedium
      ? {
          wrapper: "h-52 @md:h-60 @lg:h-[calc(50%-0.75rem)] @lg:min-h-[288px]",
          icon: "w-10 h-10 top-3 right-3 @lg:w-12 @lg:h-12 @lg:top-4 @lg:right-4",
          iconSvg: "w-4 h-4 @lg:w-5 @lg:h-5",
          padding: "p-4 @lg:p-6",
          title: "text-lg @lg:text-2xl",
          count: "text-[10px] @lg:text-xs",
        }
      : {
          wrapper: "h-52 @md:h-60",
          icon: "w-10 h-10 top-3 right-3",
          iconSvg: "w-4 h-4",
          padding: "p-4",
          title: "text-lg",
          count: "text-[10px]",
        };

  const imageUrl =
    item.image ||
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80";
  const targetHref = item.href || "#";

  const images =
    item.backgroundImages && item.backgroundImages.length > 0
      ? item.backgroundImages
      : [imageUrl];

  const activeOverlayStyle = layout?.sectionProps?.[id]?.overlayStyle as
    | OverlayType
    | undefined;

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

  useEffect(() => {
    if (images.length <= 1 || item.backgroundAnimation === "none") return;
    const timer = setInterval(
      () => setCurrentIndex((prev) => (prev + 1) % images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [images.length, item.backgroundAnimation]);

  return (
    <div className="h-full">
      <Link
        href={targetHref}
        data-layout-node={id}
        className="group relative block h-full rounded-[2rem] overflow-hidden bg-neutral-100 shadow-sm cursor-pointer transition-all duration-200 hover:ring-2 hover:ring-[var(--color-brand-primary)]"
      >
        <div className={`relative ${sizeClasses.wrapper} w-full`}>
          {/* Images (supports slideshows/ken-burns selected in the builder) */}
          <div className="absolute inset-0 bg-black pointer-events-none">
            {images.map((img: string, idx: number) => {
              const isActive = idx === currentIndex;
              const isKenBurns = item.backgroundAnimation === "ken-burns";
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
          {activeOverlayStyle ? (
            activeOverlayStyle === "accent-glow"
              ? OVERLAY_PRESETS["accent-glow"](
                  "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
                )
              : OVERLAY_PRESETS[activeOverlayStyle]
          ) : (
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity duration-500 group-hover:opacity-80 z-10 pointer-events-none" />
          )}

          <div className={`absolute bg-white text-black rounded-full flex items-center justify-center shadow-lg transition-all duration-500 group-hover:bg-[var(--color-brand-primary)] group-hover:text-white group-hover:rotate-45 z-20 ${sizeClasses.icon}`}>
            <ArrowUpRightIcon className={sizeClasses.iconSvg} />
          </div>

          <div
            className={`absolute bottom-0 left-0 right-0 z-20 ${sizeClasses.padding}`}
          >
            <p
              data-layout-node={`${id}-count`}
              ref={countRef}
              className={`font-bold uppercase tracking-[0.2em] mb-2 ${sizeClasses.count} block w-full`}
              style={countStyle}
            >
              {resolveContent(layout, `${id}-count`, item.count)}
            </p>
            <h3
              data-layout-node={`${id}-title`}
              ref={titleRef}
              className={`font-bold leading-[1.1] drop-shadow-md ${sizeClasses.title} block w-full`}
              style={titleStyle}
            >
              {resolveContent(layout, `${id}-title`, item.title)}
            </h3>
            <div className="mt-4 h-[1px] w-0 bg-white/40 transition-all duration-700 ease-in-out group-hover:w-full" />
          </div>
        </div>
      </Link>
    </div>
  );
};
