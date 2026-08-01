
"use client";
import React, { useState, useEffect } from "react";
import EditableText from "@/src/builder/EditableText";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";

// --- Types ---
export interface StoreData {
  id: number;
  store_name: string;
  phone: string;
  description: string;
  country: string;
  state: string;
  address: string;
  business_category: string;
  product_types: string[];
  story: string;
  about_store: string;
  image_one: string;
  image_two: string;
  image_three: string;
  delivery_time: string;
  policy: string;
}

// --- Dummy Data ---
const MOCK_STORE_DATA: StoreData = {
  id: 4,
  store_name: "Modern Essentials",
  phone: "08141772672",
  description:
    "We specialize in transforming visions into reality. Explore our portfolio of innovative architectural and interior design projects crafted with precision.",
  country: "Nigeria",
  state: "FCT",
  address: "Suite 009 Rock of Ages Mall Utako Abuja",
  business_category: "Interior Design",
  product_types: [],
  story:
    "Explanation of how personal information is used to maintain the security of interior agency systems, prevent unauthorized access or fraud, and protect against other unlawful activities. Assurance that personal information will only be collected and used for purposes consistent with individuals' consent or preferences, where applicable, and in accordance with applicable privacy laws and regulations.",
  about_store:
    "At NextSpace, we are passionate about creating exceptional interior and designs that elevate lifestyles and enrich experiences.",
  image_one:
    "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&q=80&w=1600",
  image_two: "",
  image_three: "",
  delivery_time: "",
  policy: "",
};

// --- Gallery Layout Data ---
const MASONRY_IMAGES = [
  {
    src: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/5]",
  },
  {
    src: "https://images.unsplash.com/photo-1573164713988-8665fc963095?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/3]",
  },
  {
    src: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-square",
  },
  {
    src: "https://images.unsplash.com/photo-1600880292089-90a7e086ee0c?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[3/4]",
  },
  {
    src: "https://images.unsplash.com/photo-1556761175-4b46a572b786?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/5]",
  },
  {
    src: "https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&q=80&w=800",
    aspect: "aspect-[4/3]",
  },
];

// --- Local Overlay Presets (Enables blur and color blends) ---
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
      <div
        className={`absolute inset-0 bg-gradient-to-t ${accentGradient} opacity-20 mix-blend-overlay z-10 pointer-events-none`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 z-10 pointer-events-none" />
    </>
  ),
  subtle: (
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10 pointer-events-none" />
  ),
};

const EMPTY_PROPS = {};

// ────── INDIVIDUAL GALLERY CARD COMPONENT ──────
const GalleryCard = ({
  id,
  defaultImg,
  aspect,
}: {
  id: string;
  defaultImg: string;
  aspect: string;
}) => {
  const props = useBuilderStore(
    (state) => state.sectionProps[id] || EMPTY_PROPS,
  );
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);

  // Sync background media with the SectionSidebar
  const images =
    props.backgroundImages ||
    (props.backgroundImage ? [props.backgroundImage] : [defaultImg]);

  const animationStyle = props.backgroundAnimation || "crossfade";
  const activeOverlayStyle = props.overlayStyle as
    | keyof typeof OVERLAY_PRESETS
    | undefined;

  const [currentIndex, setCurrentIndex] = useState(0);
  const isSelected = selectedSectionId === id;

  // Slideshow Effect
  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        setSelectedSectionId(id);
        setSelectedBlockId(null);
        setIsEditingText(false);
      }}
      className={`relative break-inside-avoid w-full overflow-hidden group rounded-md cursor-pointer transition-all duration-200 ${aspect} ${
        isSelected
          ? "ring-1 ring-[var(--color-brand-primary)] ring-inset"
          : "hover:ring-1 hover:ring-[var(--color-brand-primary)]"
      }`}
    >
      <div className="absolute inset-0 bg-[var(--color-bg-secondary)] pointer-events-none">
        {images.map((img: string, idx: number) => {
          const isActive = idx === currentIndex;
          const isKenBurns = animationStyle === "ken-burns";
          const isAnimated = images.length > 1 || isKenBurns;

          // Standard tailwind classes for all images
          let className =
            "absolute inset-0 object-cover w-full h-full transform-gpu bg-[var(--color-bg-secondary)] ";
          let inlineStyle: React.CSSProperties = { zIndex: isActive ? 1 : 0 };

          if (isAnimated) {
            // Apply inline transition for slideshows
            inlineStyle.opacity = isActive ? 1 : 0;
            inlineStyle.transform =
              isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
            inlineStyle.transition = `opacity 1s ease-in-out, transform ${isKenBurns ? "6s ease-out" : "0s"}`;
          } else {
            // Standard static image hover scale (disabled if actively selected to prevent jitter during edits)
            className += ` transition-transform duration-700 ${!isSelected ? "group-hover:scale-105" : ""}`;
          }

          return (
            <img
              key={idx}
              src={img}
              alt={`Gallery ${idx}`}
              className={className}
              style={inlineStyle}
            />
          );
        })}
      </div>

      {/* Overlays */}
      {activeOverlayStyle &&
        (activeOverlayStyle === "accent-glow"
          ? OVERLAY_PRESETS["accent-glow"]("from-orange-500 to-orange-600")
          : OVERLAY_PRESETS[activeOverlayStyle])}
    </div>
  );
};

interface AboutCanvasProps {
  store?: StoreData;
}

export default function AboutCanvas({
  store = MOCK_STORE_DATA,
}: AboutCanvasProps) {
  const heroSectionId = "about-1";

  const allSectionProps = useBuilderStore((state) => state.sectionProps);
  const heroProps = allSectionProps[heroSectionId] || EMPTY_PROPS;

  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);

  // Sync background media with the SectionSidebar for the Hero
  const heroImages =
    heroProps.backgroundImages ||
    (heroProps.backgroundImage
      ? [heroProps.backgroundImage]
      : [store.image_one]);
  const currentHeroImage = heroImages[0] || store.image_one;

  const activeOverlayStyle =
    (heroProps.overlayStyle as keyof typeof OVERLAY_PRESETS) || "frosted-glass";

  return (
    <div className="@container w-full h-full min-h-screen bg-[var(--color-bg-primary)] pb-24 transition-all">
      {/* ────── 1. HERO SECTION ────── */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          setSelectedSectionId(heroSectionId);
          setSelectedBlockId(null);
          setIsEditingText(false);
        }}
        className={`relative w-full h-[35vh] min-h-[300px] @lg:h-[45vh] flex items-center justify-center overflow-hidden bg-[var(--color-bg-secondary)] cursor-pointer transition-all ${
          selectedSectionId === heroSectionId
            ? "ring-2 ring-blue-500 ring-inset"
            : ""
        }`}
      >
        {currentHeroImage && (
          <img
            src={currentHeroImage}
            alt="About Hero"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        )}

        {/* Overlay presets applied here to render the backdrop-blur correctly */}
        {activeOverlayStyle === "accent-glow"
          ? OVERLAY_PRESETS["accent-glow"]("from-orange-500 to-orange-600")
          : OVERLAY_PRESETS[activeOverlayStyle]}

        <div className="relative z-20 w-full px-4 mt-12 @md:mt-16 flex justify-center">
          <EditableText
            id={`${heroSectionId}-title`}
            as="h1"
            defaultText="Our Story"
            className="text-4xl @md:text-5xl @lg:text-7xl text-white tracking-tight drop-shadow-md text-center"
            resizable={true}
            minWidth={200}
            maxWidth={800}
          />
        </div>
      </div>

      {/* ────── MAIN CONTENT WRAPPER ────── */}
      <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12 pt-12 @lg:pt-20 pointer-events-auto">
        {/* ────── 2. INTRO TEXT ────── */}
        <div className="max-w-3xl mb-12 @lg:mb-16">
          <EditableText
            id={`${heroSectionId}-intro`}
            as="h2"
            defaultText={store.about_store}
            className="text-2xl @md:text-3xl @lg:text-4xl text-[var(--color-text-primary)] leading-snug @lg:leading-tight tracking-tight block"
            resizable={true}
            minWidth={300}
            maxWidth={900}
          />
        </div>

        {/* ────── 3. STAGGERED MASONRY GALLERY ────── */}
        <div className="columns-2 @md:columns-3 @lg:columns-4 gap-4 @lg:gap-6 space-y-4 @lg:gap-6">
          {MASONRY_IMAGES.map((img, idx) => (
            <GalleryCard
              key={idx}
              id={`about-gallery-${idx}`}
              defaultImg={img.src}
              aspect={img.aspect}
            />
          ))}
        </div>

        {/* ────── 4. WHAT WE OFFER SECTION ────── */}
        <div className="mt-20 @lg:mt-32 pt-12 border-t border-[var(--color-border-default)]">
          <div className="grid grid-cols-1 @md:grid-cols-12 gap-8 @lg:gap-16">
            {/* Left Sidebar (Titles) */}
            <div className="@md:col-span-4 flex flex-col gap-2">
              <EditableText
                id={`${heroSectionId}-challenge-label`}
                as="span"
                defaultText="The Challenge"
                className="text-xs uppercase tracking-widest text-[var(--color-text-muted)] block"
                resizable={false}
              />
              <EditableText
                id={`${heroSectionId}-offer-title`}
                as="h3"
                defaultText="What We Offer"
                className="text-3xl @lg:text-4xl text-[var(--color-text-primary)] tracking-tight leading-tight block"
                resizable={true}
                minWidth={150}
              />
            </div>

            {/* Right Content */}
            <div className="@md:col-span-8 flex flex-col gap-6">
              <EditableText
                id={`${heroSectionId}-offer-desc`}
                as="p"
                defaultText={store.description}
                className="text-xl @lg:text-2xl text-[var(--color-text-primary)] leading-relaxed tracking-tight block"
                resizable={true}
                minWidth={250}
                maxWidth={800}
              />
              <EditableText
                id={`${heroSectionId}-offer-story`}
                as="p"
                defaultText={store.story}
                className="text-sm @lg:text-base text-[var(--color-text-secondary)] leading-loose max-w-3xl block"
                resizable={true}
                minWidth={250}
                maxWidth={800}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
 