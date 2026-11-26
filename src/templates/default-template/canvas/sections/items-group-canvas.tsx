"use client";

import React, { useState, useEffect } from "react";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import EditableText from "@/src/builder/editable-text";
import EditableIcon from "@/src/builder/editable-icon";
import {
  normalizeBackgroundAnimation,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";
import { mapProduct } from "@/src/storefront-core/catalog";
import type { CardItem } from "@/src/storefront-core/storefront.types";

/* =======================
   TYPES & INTERFACES 
======================= */
interface ItemsGroupCanvasProps {
  allItems?: CardItem;
  featuredItems?: CardItem;
  recentItems?: CardItem; 
}

/* =======================
   DEFAULT MOCK DATA
======================= */
const DEFAULT_ALL_ITEMS: CardItem = {
  title: "All Items",
  count: "124 Items Available",
  image: "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
};

const DEFAULT_FEATURED: CardItem = {
  title: "Featured",
  count: "12 Items Available",
  image: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80",
};

const DEFAULT_RECENT: CardItem = {
  title: "Recent",
  count: "24 Items Available",
  image: "https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=800&q=80",
};

const EMPTY_PROPS: Record<string, unknown> = {};

/* =======================
   MAIN CANVAS COMPONENT
======================= */
const ItemsGroupCanvas = ({
  allItems = DEFAULT_ALL_ITEMS,
  featuredItems = DEFAULT_FEATURED,
  recentItems = DEFAULT_RECENT,
}: ItemsGroupCanvasProps) => {
  const sectionProps = useBuilderStore(
    (s) => s.sectionProps["items-group"] || EMPTY_PROPS,
  );
  const storeCatalog = useBuilderStore((s) => s.storeCatalog);
  const previewDataMode = useBuilderStore((s) => s.previewDataMode);

  const liveProducts =
    previewDataMode === "live" && storeCatalog?.products?.length
      ? storeCatalog.products.map(mapProduct)
      : null;

  const resolvedAll: CardItem = liveProducts
    ? {
        ...allItems,
        count: `${liveProducts.length} Items Available`,
        image: liveProducts[0]?.image || allItems.image,
      }
    : allItems;

  const resolvedFeatured: CardItem = liveProducts
    ? {
        ...featuredItems,
        count: `${Math.min(liveProducts.length, 12)} Featured Items`,
        image:
          liveProducts[1]?.image || liveProducts[0]?.image || featuredItems.image,
      }
    : featuredItems;

  const resolvedRecent: CardItem = liveProducts
    ? {
        ...recentItems,
        count: `${Math.min(liveProducts.length, 24)} Latest Drops`,
        image:
          liveProducts[2]?.image || liveProducts[0]?.image || recentItems.image,
      }
    : recentItems;

  return (
    <CanvasSectionWrapper sectionId="items-group" pageId="home">
      <div
        className={`w-full max-w-[1200px] mx-auto px-4 ${paddingYClass(sectionProps.paddingY as string | undefined)}`}
        style={{
          fontFamily: "var(--font-body, inherit)",
          backgroundColor:
            (sectionProps.backgroundColor as string | undefined) || undefined,
        }}
      >
        {/* Unified Responsive Bento Grid Layout */}
        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-4 @lg:gap-6 @lg:h-[600px]">
          <Card id="items-group-all" item={resolvedAll} isLarge />
          <div className="grid grid-cols-2 @lg:flex @lg:flex-col gap-4 @lg:gap-6 h-full">
            <Card id="items-group-featured" item={resolvedFeatured} isMedium />
            <Card id="items-group-recent" item={resolvedRecent} isMedium />
          </div>
        </div>
      </div>
    </CanvasSectionWrapper>
  );
};

/* =======================
   SUB-COMPONENT: CARD (Now connected to Builder Store)
======================= */
const Card = ({ 
  id,
  item, 
  isMedium, 
  isLarge 
}: { 
  id: string;
  item: CardItem; 
  isMedium?: boolean; 
  isLarge?: boolean; 
}) => {
  // Zustand store connections
  const props = useBuilderStore((state) => state.sectionProps[id] || EMPTY_PROPS);
  const setSelectedSectionId = useBuilderStore((state) => state.setSelectedSectionId);
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedBlockId = useBuilderStore((state) => state.setSelectedBlockId);
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const canvasVisualScale = useBuilderStore((state) => state.canvasVisualScale);

  const isSelected = selectedSectionId === id;
  const invScale = 1 / Math.max(0.3, Math.min(2, canvasVisualScale || 1));
  const cardBadgeLabel = id.includes("featured")
    ? "Featured Card"
    : id.includes("recent")
      ? "Recent Card"
      : "All Items Card";
  const defaultImg = item.image || "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80";

  const images =
    Array.isArray(props.backgroundImages) && props.backgroundImages.length > 0
      ? (props.backgroundImages as string[])
      : props.backgroundImage
        ? [props.backgroundImage as string]
        : [defaultImg];
  const animationStyle = normalizeBackgroundAnimation(
    props.backgroundAnimation,
    "crossfade",
  );
  const activeOverlayStyle = props.overlayStyle as string | undefined;
  const activeOverlayOpacity =
    typeof props.overlayOpacity === "number" ? props.overlayOpacity : undefined;

  const [currentIndex, setCurrentIndex] = useState(0);
  const safeIndex = images.length > 0 ? currentIndex % images.length : 0;

  // Slideshow effect
  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  const sizeClasses = isLarge
    ? {
        wrapper: "h-64 @md:h-80 @lg:h-full",
        iconPos: "top-3 right-3 @lg:top-6 @lg:right-6",
        iconDefaultSize: 22,
        iconDefaultPadding: 14,
        iconLabel: "All Card Icon",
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
          iconLabel: id.includes("featured") ? "Featured Card Icon" : "Recent Card Icon",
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
          padding: "p-4",
          title: "text-lg",
          count: "text-[10px]",
        };

  return (
    <div className="h-full">
      {/* Card selection click handler & ring style */}
      <div 
        data-section-id={id}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedSectionId(id);
          setSelectedBlockId(null);
          setIsEditingText(false);
        }}
        className={`group relative block h-full rounded-[var(--radius-storefront,24px)] bg-neutral-100 shadow-sm cursor-pointer transition-[box-shadow] duration-200 ${
          isSelected ? "ring-2 ring-[var(--color-brand-primary)] ring-inset" : "hover:ring-2 hover:ring-[var(--color-brand-primary)]"
        }`}
      >
        {isSelected && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-2.5 left-2.5 z-40 origin-top-left inline-flex items-center gap-1 rounded-full bg-[#0f0e0d]/90 text-white px-2.5 py-1 shadow-md backdrop-blur-sm pointer-events-none"
            style={{ transform: `scale(${invScale})` }}
          >
            <span className="text-[11px] font-medium tracking-[-0.01em] whitespace-nowrap">
              {cardBadgeLabel}
            </span>
          </div>
        )}
        <div className={`relative ${sizeClasses.wrapper} w-full`}>
          <div className="absolute inset-0 rounded-[var(--radius-storefront,24px)] overflow-hidden pointer-events-none">
            {/* Render background media list (supports slideshows) */}
            <div className="absolute inset-0 bg-black pointer-events-none">
              {images.map((img: string, idx: number) => {
                const isActive = idx === safeIndex;
                const isKenBurns = animationStyle === "ken-burns";
                const isAnimated = images.length > 1 || isKenBurns;

                let imgClass = "absolute inset-0 w-full h-full object-cover transform-gpu ";
                const inlineStyle: React.CSSProperties = { zIndex: isActive ? 1 : 0 };

                if (isAnimated) {
                  inlineStyle.opacity = isActive ? 1 : 0;
                  inlineStyle.transform = isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
                  inlineStyle.transition = `opacity 1s ease-in-out, transform ${isKenBurns ? "6s ease-out" : "0s"}`;
                } else {
                  imgClass += `transition-transform duration-1000 ease-out ${!isSelected ? "group-hover:scale-110" : ""}`;
                }

                return (
                  <img key={idx} src={img} alt={`${item.title} - ${idx}`} className={imgClass} style={inlineStyle} />
                );
              })}
            </div>

            {/* Dynamic overlays + permanent base gradient for text legibility */}
            {activeOverlayStyle ? (
              renderOverlay(activeOverlayStyle, {
                accentGradient:
                  "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
                opacity: activeOverlayOpacity,
              })
            ) : (
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity duration-500 group-hover:opacity-80 z-10 pointer-events-none" />
            )}
          </div>
          
          <div className={`absolute z-20 ${sizeClasses.iconPos}`}>
            <EditableIcon
              id={`${id}-icon`}
              defaultIcon="arrow-up-right"
              label={sizeClasses.iconLabel}
              defaultSize={sizeClasses.iconDefaultSize}
              defaultPadding={sizeClasses.iconDefaultPadding}
              defaultBorderRadius="9999px"
              minWidth={24}
              maxWidth={96}
              className="bg-white text-black shadow-lg transition-[background-color,color,transform] duration-500 group-hover:bg-[var(--color-brand-primary)] group-hover:text-white group-hover:rotate-45"
            />
          </div>

          <div className={`absolute bottom-0 left-0 right-0 z-20 ${sizeClasses.padding}`}>
            <EditableText
              id={`${id}-count`}
              as="p"
              defaultText={item.count}
              className={`font-bold uppercase tracking-[0.2em] mb-2 ${sizeClasses.count} block`}
              style={{
                display: "block",
                color: "rgba(255, 255, 255, 0.8)",
                fontFamily: "var(--font-body, inherit)",
              }}
              resizable={true}
              minWidth={80}
              maxWidth={300}
            />
            <EditableText
              id={`${id}-title`}
              as="h3"
              defaultText={item.title}
              className={`font-bold leading-[1.1] drop-shadow-md ${sizeClasses.title} block`}
              style={{
                display: "block",
                color: "#ffffff",
                fontFamily: "var(--font-heading, inherit)",
              }}
              resizable={true}
              minWidth={100}
              maxWidth={400}
            />
            <div className="mt-4 h-[1px] w-0 bg-white/40 transition-[width] duration-700 ease-in-out group-hover:w-full" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ItemsGroupCanvas;