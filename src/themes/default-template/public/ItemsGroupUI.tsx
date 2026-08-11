"use client";

import React, { useState, useEffect } from "react";
import { ArrowUpRightIcon } from "@/src/components/icons";
import Link from "next/link";

/* =======================
   TYPES & INTERFACES
======================= */
export interface CardItem {
  title: string;
  count: string;
  image: string | null;
  href?: string;
  // 👇 Images selected in the builder canvas (supports slideshows)
  backgroundImages?: string[];
  backgroundAnimation?: "none" | "crossfade" | "ken-burns";
}

export interface ItemsGroupUIProps {
  allItems?: CardItem;
  featuredItems?: CardItem;
  recentItems?: CardItem;

  // 👇 NEW: Brand Customization Props
  titleTextColor?: string;
  titleFontFamily?: string;
  titleFormats?: string[];

  countTextColor?: string;
  countFontFamily?: string;
  countFormats?: string[];

  accentColor?: string; // Used for the hover state on the arrow icon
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

// Helper function to map format arrays (identical to HeroUI)
const getFormatStyles = (
  formats?: string[],
  defaultWeight: "normal" | "bold" = "normal",
) => {
  if (!formats)
    return {
      fontWeight: defaultWeight,
      fontStyle: "normal",
      textDecoration: "none",
    };
  return {
    fontWeight: formats.includes("bold") ? "bold" : "normal",
    fontStyle: formats.includes("italic") ? "italic" : "normal",
    textDecoration: formats.includes("underline") ? "underline" : "none",
  };
};

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function ItemsGroupUI({
  allItems = DEFAULT_ALL_ITEMS,
  featuredItems = DEFAULT_FEATURED,
  recentItems = DEFAULT_RECENT,

  // Destructure styles
  titleTextColor,
  titleFontFamily,
  titleFormats,
  countTextColor,
  countFontFamily,
  countFormats,
  accentColor = "#ea580c", // Default fallback orange
}: ItemsGroupUIProps) {
  // Bundle styles to pass cleanly to the Card sub-component
  const cardStyles = {
    titleTextColor,
    titleFontFamily,
    titleFormats,
    countTextColor,
    countFontFamily,
    countFormats,
    accentColor,
  };

  return (
    <section
      className="w-full max-w-[1200px] mx-auto p-4"
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      {/* Mobile Layout (Stacked) */}
      <div className="flex flex-col gap-4 lg:hidden">
        <Card item={allItems} styles={cardStyles} />
        <div className="grid grid-cols-2 gap-4">
          <Card item={featuredItems} isSmall styles={cardStyles} />
          <Card item={recentItems} isSmall styles={cardStyles} />
        </div>
      </div>

      {/* Desktop Layout (Bento Grid Style) */}
      <div className="hidden lg:grid lg:grid-cols-2 lg:gap-6 h-[600px]">
        <Card item={allItems} isLarge styles={cardStyles} />
        <div className="flex flex-col gap-6 h-full">
          <Card item={featuredItems} isMedium styles={cardStyles} />
          <Card item={recentItems} isMedium styles={cardStyles} />
        </div>
      </div>
    </section>
  );
}

/* =======================
   SUB-COMPONENT: CARD
======================= */
const Card = ({
  item,
  isSmall,
  isMedium,
  isLarge,
  styles,
}: {
  item: CardItem;
  isSmall?: boolean;
  isMedium?: boolean;
  isLarge?: boolean;
  styles: any;
}) => {
  const sizeClasses = isSmall
    ? {
        wrapper: "h-52 md:h-60",
        icon: "w-10 h-10 top-3 right-3",
        iconSvg: "w-4 h-4",
        padding: "p-4",
        title: "text-lg",
        count: "text-[10px]",
      }
    : isMedium
      ? {
          wrapper: "h-[calc(50%-0.75rem)] min-h-[288px]",
          icon: "w-12 h-12 top-4 right-4",
          iconSvg: "w-5 h-5",
          padding: "p-6",
          title: "text-2xl",
          count: "text-xs",
        }
      : isLarge
        ? {
            wrapper: "h-full",
            icon: "w-16 h-16 top-6 right-6",
            iconSvg: "w-6 h-6",
            padding: "p-10",
            title: "text-5xl",
            count: "text-sm",
          }
        : {
            wrapper: "h-64",
            icon: "w-12 h-12 top-4 right-4",
            iconSvg: "w-5 h-5",
            padding: "p-6",
            title: "text-2xl",
            count: "text-xs",
          };

  const imageUrl =
    item.image ||
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80";
  const targetHref = item.href || "#";

  const images =
    item.backgroundImages && item.backgroundImages.length > 0
      ? item.backgroundImages
      : [imageUrl];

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
        className="group relative block h-full rounded-[2rem] overflow-hidden bg-neutral-100 shadow-sm cursor-pointer"
        // 👇 Passes custom hover color to Tailwind using a CSS variable trick
        style={{ "--card-accent": styles.accentColor } as React.CSSProperties}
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
                  alt={item.title}
                  className={imgClass}
                  style={inlineStyle}
                />
              );
            })}
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity duration-500 group-hover:opacity-80" />

          {/* Changed group-hover:bg-[#ea580c] to group-hover:bg-[var(--card-accent)] */}
          <div
            className={`absolute bg-white text-black rounded-full flex items-center justify-center shadow-lg transition-all duration-500 group-hover:bg-[var(--card-accent)] group-hover:text-white group-hover:rotate-45 ${sizeClasses.icon}`}
          >
            <ArrowUpRightIcon className={sizeClasses.iconSvg} />
          </div>

          <div
            className={`absolute bottom-0 left-0 right-0 z-10 ${sizeClasses.padding}`}
          >
            <p
              className={`uppercase tracking-[0.2em] mb-2 ${sizeClasses.count}`}
              style={{
                color: styles.countTextColor || "rgba(255,255,255,0.6)", // Fallback to original white/60
                fontFamily:
                  styles.countFontFamily || "var(--font-body, inherit)",
                ...getFormatStyles(styles.countFormats, "bold"),
              }}
            >
              {item.count}
            </p>
            <h3
              className={`leading-[1.1] ${sizeClasses.title}`}
              style={{
                color: styles.titleTextColor || "#ffffff",
                fontFamily:
                  styles.titleFontFamily || "var(--font-heading, inherit)",
                ...getFormatStyles(styles.titleFormats, "bold"),
              }}
            >
              {item.title}
            </h3>
            <div className="mt-4 h-[1px] w-0 bg-white/40 transition-all duration-700 ease-in-out group-hover:w-full" />
          </div>
        </div>
      </Link>
    </div>
  );
};
