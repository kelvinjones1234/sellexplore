"use client";

import React, { useState, useEffect } from "react";
import { ArrowUpRightIcon } from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";

/* =======================
   TYPES & INTERFACES 
======================= */
interface CardItem {
  title: string;
  count: string;
  image: string | null;
}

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

// --- Local Overlay Presets (From your reference) ---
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

const EMPTY_PROPS = {};

/* =======================
   MAIN CANVAS COMPONENT
======================= */
const ItemsGroupCanvas = ({ 
  allItems = DEFAULT_ALL_ITEMS,
  featuredItems = DEFAULT_FEATURED,
  recentItems = DEFAULT_RECENT
}: ItemsGroupCanvasProps) => {
  return (
    <div 
      className="w-full max-w-[1200px] mx-auto p-4"
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      {/* Mobile Layout (Stacked) */}
      <div className="flex flex-col gap-4 @lg:hidden">
        <Card id="items-group-all" item={allItems} />
        <div className="grid grid-cols-2 gap-4">
          <Card id="items-group-featured" item={featuredItems} isSmall />
          <Card id="items-group-recent" item={recentItems} isSmall />
        </div>
      </div>

      {/* Desktop Layout (Bento Grid Style) */}
      <div className="hidden @lg:grid @lg:grid-cols-2 @lg:gap-6 h-[600px]">
        <Card id="items-group-all" item={allItems} isLarge />
        <div className="flex flex-col gap-6 h-full">
          <Card id="items-group-featured" item={featuredItems} isMedium />
          <Card id="items-group-recent" item={recentItems} isMedium />
        </div>
      </div>
    </div>
  );
};

/* =======================
   SUB-COMPONENT: CARD (Now connected to Builder Store)
======================= */
const Card = ({ 
  id,
  item, 
  isSmall, 
  isMedium, 
  isLarge 
}: { 
  id: string;
  item: CardItem; 
  isSmall?: boolean; 
  isMedium?: boolean; 
  isLarge?: boolean; 
}) => {
  // 🟢 1. Zustand Store Connections
  const props = useBuilderStore((state) => state.sectionProps[id] || EMPTY_PROPS);
  const setSelectedSectionId = useBuilderStore((state) => state.setSelectedSectionId);
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedBlockId = useBuilderStore((state) => state.setSelectedBlockId);
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);

  const isSelected = selectedSectionId === id;
  const defaultImg = item.image || "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80";

  // 🟢 2. Sync background media with the SectionSidebar
  const images = props.backgroundImages || (props.backgroundImage ? [props.backgroundImage] : [defaultImg]);
  const animationStyle = props.backgroundAnimation || "none";
  const activeOverlayStyle = props.overlayStyle as keyof typeof OVERLAY_PRESETS | undefined;

  const [currentIndex, setCurrentIndex] = useState(0);

  // 🟢 3. Slideshow Effect
  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  const sizeClasses = isSmall
    ? { wrapper: "h-52 @md:h-60", icon: "w-10 h-10 top-3 right-3", iconSvg: "w-4 h-4", padding: "p-4", title: "text-lg", count: "text-[10px]" }
    : isMedium
    ? { wrapper: "h-[calc(50%-0.75rem)] min-h-[288px]", icon: "w-12 h-12 top-4 right-4", iconSvg: "w-5 h-5", padding: "p-6", title: "text-2xl", count: "text-xs" }
    : isLarge
    ? { wrapper: "h-full", icon: "w-16 h-16 top-6 right-6", iconSvg: "w-6 h-6", padding: "p-10", title: "text-5xl", count: "text-sm" }
    : { wrapper: "h-64", icon: "w-12 h-12 top-4 right-4", iconSvg: "w-5 h-5", padding: "p-6", title: "text-2xl", count: "text-xs" };

  return (
    <div className="h-full">
      {/* 🟢 4. Card Selection Click Handler & Ring Style */}
      <div 
        onClick={(e) => {
          e.stopPropagation();
          setSelectedSectionId(id);
          setSelectedBlockId(null);
          setIsEditingText(false);
        }}
        className={`group relative block h-full rounded-[2rem] overflow-hidden bg-neutral-100 shadow-sm cursor-pointer transition-all duration-200 ${
          isSelected ? "ring-1 ring-[var(--color-brand-primary)] ring-inset" : "hover:ring-2 hover:ring-[var(--color-brand-primary)]"
        }`}
      >
        <div className={`relative ${sizeClasses.wrapper} w-full`}>
          
          {/* 🟢 5. Render Background Media List (supports slideshows) */}
          <div className="absolute inset-0 bg-black pointer-events-none">
            {images.map((img: string, idx: number) => {
              const isActive = idx === currentIndex;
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

          {/* 🟢 6. Dynamic Overlays + Permanent base gradient for text legibility */}
          {activeOverlayStyle ? (
            activeOverlayStyle === "accent-glow"
              ? OVERLAY_PRESETS["accent-glow"]("from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]")
              : OVERLAY_PRESETS[activeOverlayStyle]
          ) : (
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity duration-500 group-hover:opacity-80 z-10 pointer-events-none" />
          )}
          
          <div className={`absolute bg-white text-black rounded-full flex items-center justify-center shadow-lg transition-all duration-500 group-hover:bg-[var(--color-brand-primary)] group-hover:text-white group-hover:rotate-45 z-20 ${sizeClasses.icon}`}>
            <ArrowUpRightIcon className={sizeClasses.iconSvg} />
          </div>

          <div className={`absolute bottom-0 left-0 right-0 z-20 ${sizeClasses.padding}`}>
            <p className={`text-white/80 font-bold uppercase tracking-[0.2em] mb-2 ${sizeClasses.count}`}>
              {item.count}
            </p>
            <h3 className={`font-bold text-white leading-[1.1] drop-shadow-md ${sizeClasses.title}`} style={{ fontFamily: "var(--font-heading, inherit)" }}>
              {item.title}
            </h3>
            <div className="mt-4 h-[1px] w-0 bg-white/40 transition-all duration-700 ease-in-out group-hover:w-full" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ItemsGroupCanvas;