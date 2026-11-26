"use client";

import React, { useEffect, useState } from "react";
import EditableText from "@/src/builder/editable-text";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  ABOUT_MASONRY_IMAGES,
  DEFAULT_ABOUT_HERO_IMAGE,
  resolveAboutDefaults,
} from "@/src/templates/default-template/shared/about-defaults";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";
import {
  masonryColsClass,
  normalizeBackgroundAnimation,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";

const EMPTY_PROPS: Record<string, unknown> = {};

function GalleryCard({
  id,
  defaultImg,
  aspect,
}: {
  id: string;
  defaultImg: string;
  aspect: string;
}) {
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
  const isSelected = selectedSectionId === id;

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
      className={`relative break-inside-avoid w-full overflow-hidden group rounded-[var(--radius-storefront,12px)] cursor-pointer transition-[box-shadow] duration-200 ${aspect} ${
        isSelected
          ? "ring-2 ring-[#BC5633] ring-inset"
          : "hover:ring-1 hover:ring-[#BC5633]"
      }`}
    >
      <div className="absolute inset-0 bg-[#f1f5f9] pointer-events-none">
        {images.map((img: string, idx: number) => {
          const isActive = idx === currentIndex;
          const isKenBurns = animationStyle === "ken-burns";
          const isAnimated = images.length > 1 || isKenBurns;

          let className =
            "absolute inset-0 object-cover w-full h-full transform-gpu bg-[#f1f5f9] ";
          const inlineStyle: React.CSSProperties = { zIndex: isActive ? 1 : 0 };

          if (isAnimated) {
            inlineStyle.opacity = isActive ? 1 : 0;
            inlineStyle.transform =
              isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
            inlineStyle.transition = `opacity 1s ease-in-out, transform ${isKenBurns ? "6s ease-out" : "0s"}`;
          } else {
            className += `transition-transform duration-700 ${!isSelected ? "group-hover:scale-105" : ""}`;
          }

          return (
            <img
              key={idx}
              src={img}
              alt={`Gallery ${idx + 1}`}
              className={className}
              style={inlineStyle}
            />
          );
        })}
      </div>

      {activeOverlayStyle &&
        renderOverlay(activeOverlayStyle, {
          accentGradient:
            "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
          opacity: activeOverlayOpacity,
        })}
    </div>
  );
}

export default function AboutCanvas() {
  const heroSectionId = "about-1";
  const storeName = useBuilderStore((state) => state.storeInfo.storeName);
  const defaults = resolveAboutDefaults(storeName);

  const allSectionProps = useBuilderStore((state) => state.sectionProps);
  const heroProps = allSectionProps[heroSectionId] || EMPTY_PROPS;
  const galleryProps = allSectionProps["about-gallery"] || EMPTY_PROPS;
  const offerProps = allSectionProps["about-offer"] || EMPTY_PROPS;

  const heroImages =
    Array.isArray(heroProps.backgroundImages) &&
    heroProps.backgroundImages.length > 0
      ? (heroProps.backgroundImages as string[])
      : heroProps.backgroundImage
        ? [heroProps.backgroundImage as string]
        : [DEFAULT_ABOUT_HERO_IMAGE];

  const heroAnimation = normalizeBackgroundAnimation(
    heroProps.backgroundAnimation,
    "crossfade",
  );
  const activeOverlayStyle =
    (heroProps.overlayStyle as string | undefined) || "frosted-glass";
  const activeOverlayOpacity =
    typeof heroProps.overlayOpacity === "number"
      ? heroProps.overlayOpacity
      : undefined;
  const heroHeight =
    (heroProps.height as string | undefined) ||
    "h-[35vh] min-h-[300px] @lg:h-[45vh]";

  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    if (heroImages.length <= 1 || heroAnimation === "none") return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroImages.length, heroAnimation]);

  const galleryCols = Number(galleryProps.columns ?? 4);
  const offerPaddingY = offerProps.paddingY as string | undefined;

  return (
    <div className="@container w-full h-full min-h-screen bg-[var(--color-bg-primary)] pb-24">
      {/* ────── 1. HERO + INTRO SECTION ────── */}
      <CanvasSectionWrapper sectionId={heroSectionId} pageId="about">
        <div
          className={`relative w-full ${heroHeight} flex items-center justify-center overflow-hidden bg-[var(--color-bg-secondary)] cursor-pointer`}
        >
          {heroImages.map((img, idx) => {
            const isActive = idx === heroIndex;
            const isKenBurns = heroAnimation === "ken-burns";
            return (
              <img
                key={idx}
                src={img}
                alt={`About Hero ${idx + 1}`}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none transform-gpu"
                style={{
                  opacity: isActive ? 1 : 0,
                  transform:
                    isActive && isKenBurns ? "scale(1.1)" : "scale(1)",
                  transition: `opacity 1s ease-in-out, transform ${isKenBurns ? "6s ease-out" : "0s"}`,
                  zIndex: isActive ? 1 : 0,
                }}
              />
            );
          })}

          {renderOverlay(activeOverlayStyle, {
            accentGradient:
              "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
            opacity: activeOverlayOpacity,
          })}

          <div className="relative z-20 w-full px-4 mt-12 @md:mt-16 flex justify-center">
            <EditableText
              id={`${heroSectionId}-title`}
              as="h1"
              defaultText={defaults.title}
              className="text-4xl @md:text-5xl @lg:text-7xl text-white tracking-tight drop-shadow-md text-center"
              resizable={true}
              minWidth={200}
              maxWidth={800}
            />
          </div>
        </div>

        <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12 pt-12 @lg:pt-20 pointer-events-auto">
          <div className="max-w-3xl mb-12 @lg:mb-16">
            <EditableText
              id={`${heroSectionId}-intro`}
              as="h2"
              defaultText={defaults.intro}
              className="text-2xl @md:text-3xl @lg:text-4xl text-[var(--color-text-primary)] leading-snug @lg:leading-tight tracking-tight block"
              resizable={true}
              minWidth={300}
              maxWidth={900}
            />
          </div>
        </div>
      </CanvasSectionWrapper>

      <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12 pointer-events-auto">
        {/* ────── 2. STAGGERED MASONRY GALLERY ────── */}
        <CanvasSectionWrapper sectionId="about-gallery" pageId="about">
          <div
            className={`${masonryColsClass(galleryCols)} gap-4 @lg:gap-6 space-y-4 @lg:space-y-6`}
          >
            {ABOUT_MASONRY_IMAGES.map((img, idx) => (
              <GalleryCard
                key={idx}
                id={`about-gallery-${idx}`}
                defaultImg={img.src}
                aspect={img.aspect}
              />
            ))}
          </div>
        </CanvasSectionWrapper>

        {/* ────── 3. WHAT WE OFFER SECTION ────── */}
        <CanvasSectionWrapper sectionId="about-offer" pageId="about">
          <div
            className={`mt-20 @lg:mt-32 border-t border-[var(--color-border-default)] ${paddingYClass(offerPaddingY)}`}
          >
            <div className="grid grid-cols-1 @md:grid-cols-12 gap-8 @lg:gap-16">
              <div className="@md:col-span-4 flex flex-col items-start gap-2">
                <EditableText
                  id={`${heroSectionId}-challenge-label`}
                  as="span"
                  defaultText={defaults.challengeLabel}
                  className="text-xs uppercase tracking-widest text-[var(--color-text-muted)] block"
                  resizable={false}
                />
                <EditableText
                  id={`${heroSectionId}-offer-title`}
                  as="h3"
                  defaultText={defaults.offerTitle}
                  className="text-3xl @lg:text-4xl text-[var(--color-text-primary)] tracking-tight leading-tight block"
                  resizable={true}
                  minWidth={150}
                />
              </div>

              <div className="@md:col-span-8 flex flex-col items-start gap-6">
                <EditableText
                  id={`${heroSectionId}-offer-desc`}
                  as="p"
                  defaultText={defaults.offerDesc}
                  className="text-xl @lg:text-2xl text-[var(--color-text-primary)] leading-relaxed tracking-tight block"
                  resizable={true}
                  minWidth={250}
                  maxWidth={800}
                />
                <EditableText
                  id={`${heroSectionId}-offer-story`}
                  as="p"
                  defaultText={defaults.offerStory}
                  className="text-sm @lg:text-base text-[var(--color-text-secondary)] leading-loose max-w-3xl block"
                  resizable={true}
                  minWidth={250}
                  maxWidth={800}
                />
              </div>
            </div>
          </div>
        </CanvasSectionWrapper>
      </div>
    </div>
  );
}
