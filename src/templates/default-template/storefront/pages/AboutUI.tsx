// src/templates/default-template/storefront/pages/AboutUI.tsx
//
// Public renderer for the About page. Mirrors the sections exposed by the
// builder's AboutPageCanvas (hero, intro, gallery, what-we-offer) but reads
// all customization from the saved StorePage layout instead of the builder
// store. Uses useScaledTextStyle (a client hook) so it must be a client
// component; it still renders from server-fetched JSON props.
"use client";

import React from "react";
import { resolveElementStyles, MobileLayoutStyles } from "../../shared/layoutUtils";
import { useScaledTextStyle } from "../../shared/useScaledTextStyle";
import { resolveAboutDefaults } from "../../shared/aboutDefaults";

interface AboutUIProps {
  storeData?: any;
  customLayout?: any;
}

const OVERLAY_PRESETS: Record<string, React.ReactNode> = {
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
  "accent-glow": (
    <>
      <div className="absolute inset-0 bg-black/40 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-orange-500 to-orange-600 opacity-20 mix-blend-overlay z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 z-10 pointer-events-none" />
    </>
  ),
  subtle: (
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10 pointer-events-none" />
  ),
};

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

export default function AboutUI({ storeData, customLayout }: AboutUIProps) {
  const storeName = storeData?.store_name || storeData?.name || "";
  const heroImage = storeData?.logo || "";

  const layout = customLayout || {};
  const content = layout.content || {};
  const sectionProps = layout.sectionProps || {};

  // Unsaved default content comes from the SAME shared placeholders as the
  // canvas, so the About page renders identically in the builder and here.
  const defaults = resolveAboutDefaults(storeName);

const heroSectionId = "about-1";
const heroProps = sectionProps[heroSectionId] || {};
const heroImages =
  heroProps.backgroundImages ||
  (heroProps.backgroundImage ? [heroProps.backgroundImage] : null);
const activeHeroImage =
  (heroImages && heroImages[0]) || heroImage || null;
const activeOverlay =
  (heroProps.overlayStyle as keyof typeof OVERLAY_PRESETS) || "frosted-glass";

const styles = {
  title: resolveElementStyles(layout, `${heroSectionId}-title`),
  intro: resolveElementStyles(layout, `${heroSectionId}-intro`),
  challengeLabel: resolveElementStyles(
    layout,
    `${heroSectionId}-challenge-label`,
  ),
  offerTitle: resolveElementStyles(layout, `${heroSectionId}-offer-title`),
  offerDesc: resolveElementStyles(layout, `${heroSectionId}-offer-desc`),
  offerStory: resolveElementStyles(layout, `${heroSectionId}-offer-story`),
};

const {
  ref: titleRef,
  style: titleStyle,
} = useScaledTextStyle(layout, `${heroSectionId}-title`, styles.title);
const {
  ref: introRef,
  style: introStyle,
} = useScaledTextStyle(layout, `${heroSectionId}-intro`, styles.intro);
const {
  ref: challengeLabelRef,
  style: challengeLabelStyle,
} = useScaledTextStyle(
  layout,
  `${heroSectionId}-challenge-label`,
  styles.challengeLabel,
);
const {
  ref: offerTitleRef,
  style: offerTitleStyle,
} = useScaledTextStyle(layout, `${heroSectionId}-offer-title`, styles.offerTitle);
const {
  ref: offerDescRef,
  style: offerDescStyle,
} = useScaledTextStyle(layout, `${heroSectionId}-offer-desc`, styles.offerDesc);
const {
  ref: offerStoryRef,
  style: offerStoryStyle,
} = useScaledTextStyle(layout, `${heroSectionId}-offer-story`, styles.offerStory);

  return (
    <div className="@container">
      {/* ────── 1. HERO ────── */}
      <div className="relative w-full h-[35vh] min-h-[300px] @lg:h-[45vh] flex items-center justify-center overflow-hidden bg-[var(--color-bg-secondary)]">
        {activeHeroImage && (
          <img
            src={activeHeroImage}
            alt="About Hero"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        {OVERLAY_PRESETS[activeOverlay] ?? OVERLAY_PRESETS["frosted-glass"]}
        <h1
          data-layout-node={`${heroSectionId}-title`}
          ref={titleRef}
          className="relative z-20 max-w-[800px] text-center px-4 text-4xl @md:text-5xl @lg:text-7xl text-white tracking-tight drop-shadow-md"
          style={titleStyle}
        >
          {content[`${heroSectionId}-title`] || defaults.title}
        </h1>
      </div>

      {/* ────── 2. MAIN CONTENT ────── */}
      <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12 pt-12 @lg:pt-20">
        {/* INTRO */}
        <div className="max-w-3xl mb-12 @lg:mb-16">
          <h2
            data-layout-node={`${heroSectionId}-intro`}
            ref={introRef}
            className="text-2xl @md:text-3xl @lg:text-4xl text-[var(--color-text-primary)] leading-snug @lg:leading-tight tracking-tight"
            style={introStyle}
          >
            {content[`${heroSectionId}-intro`] || defaults.intro}
          </h2>
        </div>

        {/* ────── 3. GALLERY ────── */}
        <div className="columns-2 @md:columns-3 @lg:columns-4 gap-4 @lg:gap-6 space-y-4">
          {MASONRY_IMAGES.map((img, idx) => {
            const cardProps = sectionProps[`about-gallery-${idx}`] || {};
            const images =
              cardProps.backgroundImages ||
              (cardProps.backgroundImage
                ? [cardProps.backgroundImage]
                : [img.src]);
            return (
              <div
                key={idx}
                className={`relative break-inside-avoid w-full overflow-hidden rounded-md ${img.aspect}`}
              >
                <img
                  src={images[0]}
                  alt={`Gallery ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </div>
            );
          })}
        </div>

        {/* ────── 4. WHAT WE OFFER ────── */}
        <div className="mt-20 @lg:mt-32 py-12 border-t border-[var(--color-border-default)]">
          <div className="grid grid-cols-1 @md:grid-cols-12 gap-8 @lg:gap-16">
            <div className="@md:col-span-4 flex flex-col gap-2">
              <span
                data-layout-node={`${heroSectionId}-challenge-label`}
                ref={challengeLabelRef}
                className="text-xs uppercase tracking-widest text-[var(--color-text-muted)]"
                style={challengeLabelStyle}
              >
                {content[`${heroSectionId}-challenge-label`] || defaults.challengeLabel}
              </span>
              <h3
                data-layout-node={`${heroSectionId}-offer-title`}
                ref={offerTitleRef}
                className="text-3xl @lg:text-4xl text-[var(--color-text-primary)] tracking-tight leading-tight"
                style={offerTitleStyle}
              >
                {content[`${heroSectionId}-offer-title`] || defaults.offerTitle}
              </h3>
            </div>

            <div className="@md:col-span-8 flex flex-col gap-6">
              <p
                data-layout-node={`${heroSectionId}-offer-desc`}
                ref={offerDescRef}
                className="text-xl @lg:text-2xl text-[var(--color-text-primary)] leading-relaxed tracking-tight"
                style={offerDescStyle}
              >
                {content[`${heroSectionId}-offer-desc`] || defaults.offerDesc}
              </p>
              <p
                data-layout-node={`${heroSectionId}-offer-story`}
                ref={offerStoryRef}
                className="text-sm @lg:text-base text-[var(--color-text-secondary)] leading-loose max-w-3xl"
                style={offerStoryStyle}
              >
                {content[`${heroSectionId}-offer-story`] || defaults.offerStory}
              </p>
            </div>
          </div>
        </div>
      </div>
      <MobileLayoutStyles
        layout={layout}
        ids={[
          `${heroSectionId}-title`,
          `${heroSectionId}-intro`,
          `${heroSectionId}-challenge-label`,
          `${heroSectionId}-offer-title`,
          `${heroSectionId}-offer-desc`,
          `${heroSectionId}-offer-story`,
        ]}
      />
    </div>
  );
}