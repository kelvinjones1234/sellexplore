"use client";

import React, { useEffect, useState } from "react";
import {
  masonryColsClass,
  MobileLayoutStyles,
  normalizeBackgroundAnimation,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";
import {
  canvasToLayoutShape,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import {
  ABOUT_MASONRY_IMAGES,
  DEFAULT_ABOUT_HERO_IMAGE,
  resolveAboutDefaults,
} from "../shared/about-defaults";

function GalleryCard({
  id,
  defaultImg,
  aspect,
  cardProps,
}: {
  id: string;
  defaultImg: string;
  aspect: string;
  cardProps: Record<string, unknown>;
}) {
  const editor = useOS2Editor();
  const isDesignMode = editor.isDesignMode;
  const isSelected = isDesignMode && editor.selectedSubSectionId === id;

  const images =
    Array.isArray(cardProps.backgroundImages) &&
    cardProps.backgroundImages.length > 0
      ? (cardProps.backgroundImages as string[])
      : typeof cardProps.backgroundImage === "string" && cardProps.backgroundImage
        ? [cardProps.backgroundImage]
        : [defaultImg];

  const animationStyle = normalizeBackgroundAnimation(
    cardProps.backgroundAnimation,
    "crossfade",
  );
  const activeOverlayStyle = cardProps.overlayStyle as string | undefined;
  const activeOverlayOpacity =
    typeof cardProps.overlayOpacity === "number"
      ? cardProps.overlayOpacity
      : undefined;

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
    <div
      onClick={
        isDesignMode
          ? (e) => {
              e.stopPropagation();
              editor.onSelectSubSection?.(id);
            }
          : undefined
      }
      className={`relative break-inside-avoid w-full overflow-hidden group rounded-[var(--radius-storefront,12px)] transition-[box-shadow] duration-200 ${aspect} ${
        isDesignMode
          ? isSelected
            ? "ring-2 ring-[#BC5633] ring-inset cursor-pointer"
            : "hover:ring-1 hover:ring-[#BC5633] cursor-pointer"
          : ""
      }`}
    >
      <div className="relative w-full h-full bg-[#f1f5f9] pointer-events-none">
        {images.map((img, idx) => {
          const isActive = idx === safeIndex;
          const isKenBurns = animationStyle === "ken-burns";
          const isAnimated = images.length > 1 || isKenBurns;

          let imgClass = "absolute inset-0 object-cover w-full h-full transform-gpu ";
          const inlineStyle: React.CSSProperties = { zIndex: isActive ? 1 : 0 };

          if (isAnimated) {
            inlineStyle.opacity = isActive ? 1 : 0;
            inlineStyle.transform =
              isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
            inlineStyle.transition = `opacity 1s ease-in-out, transform ${
              isKenBurns ? "6s ease-out" : "0s"
            }`;
          } else {
            imgClass += `transition-transform duration-700 ${
              !isSelected ? "group-hover:scale-105" : ""
            }`;
          }

          return (
            <img
              key={`${img}-${idx}`}
              src={img}
              alt={`Gallery ${idx + 1}`}
              className={imgClass}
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

export function AboutHeroSection({
  sectionId,
  settings,
  canvas,
  storeData,
  isDesignMode,
}: OS2SectionRenderProps) {
  const defaults = resolveAboutDefaults(storeData.store_name || "");
  const heroImages =
    Array.isArray(settings.backgroundImages) && settings.backgroundImages.length > 0
      ? (settings.backgroundImages as string[])
      : typeof settings.backgroundImage === "string" && settings.backgroundImage
        ? [settings.backgroundImage]
        : [DEFAULT_ABOUT_HERO_IMAGE];

  const heroAnimation = normalizeBackgroundAnimation(
    settings.backgroundAnimation,
    "crossfade",
  );
  const activeOverlayStyle =
    (settings.overlayStyle as string | undefined) || "frosted-glass";
  const activeOverlayOpacity =
    typeof settings.overlayOpacity === "number"
      ? settings.overlayOpacity
      : undefined;
  const heroHeight =
    (settings.height as string | undefined) ||
    "h-[35vh] min-h-[300px] @lg:h-[45vh]";

  const [heroIndex, setHeroIndex] = useState(0);
  const safeHeroIndex = heroImages.length > 0 ? heroIndex % heroImages.length : 0;

  useEffect(() => {
    if (heroImages.length <= 1 || heroAnimation === "none") return;
    const timer = setInterval(
      () => setHeroIndex((prev) => (prev + 1) % heroImages.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [heroImages.length, heroAnimation]);

  const titleId = `${sectionId}-title`;
  const introId = `${sectionId}-intro`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <div className="@container w-full bg-[var(--color-bg-primary)]">
      <div
        className={`relative w-full ${heroHeight} flex items-center justify-center overflow-hidden bg-[var(--color-bg-secondary)]`}
      >
        {heroImages.map((img, idx) => {
          const isActive = idx === safeHeroIndex;
          const isKenBurns = heroAnimation === "ken-burns";
          return (
            <img
              key={`${img}-${idx}`}
              src={img}
              alt={`About Hero ${idx + 1}`}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none transform-gpu"
              style={{
                opacity: isActive ? 1 : 0,
                transform: isActive && isKenBurns ? "scale(1.1)" : "scale(1)",
                transition: `opacity 1s ease-in-out, transform ${
                  isKenBurns ? "6s ease-out" : "0s"
                }`,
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
          <OS2CanvasText
            id={titleId}
            canvas={canvas}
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
          <OS2CanvasText
            id={introId}
            canvas={canvas}
            as="h2"
            defaultText={defaults.intro}
            className="text-2xl @md:text-3xl @lg:text-4xl text-[var(--color-text-primary)] leading-snug @lg:leading-tight tracking-tight block"
            resizable={true}
            minWidth={300}
            maxWidth={900}
          />
        </div>
      </div>

      {!isDesignMode && <MobileLayoutStyles layout={layout} ids={[titleId, introId]} />}
    </div>
  );
}

export function AboutGallerySection({
  settings,
  canvas,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const galleryCols = Number(settings.columns ?? 4);

  return (
    <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12">
      <div
        className={`${masonryColsClass(galleryCols)} gap-4 @lg:gap-6 space-y-4 @lg:space-y-6`}
      >
        {ABOUT_MASONRY_IMAGES.map((img, idx) => {
          const cardId = `about-gallery-${idx}`;
          const cardProps =
            (isDesignMode
              ? editor.activeSectionProps?.[cardId]
              : canvas?.subSections?.[cardId]) ?? {};
          return (
            <GalleryCard
              key={cardId}
              id={cardId}
              defaultImg={img.src}
              aspect={img.aspect}
              cardProps={cardProps}
            />
          );
        })}
      </div>
    </div>
  );
}

export function AboutOfferSection({
  settings,
  canvas,
  storeData,
  isDesignMode,
}: OS2SectionRenderProps) {
  const defaults = resolveAboutDefaults(storeData.store_name || "");
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";

  const challengeLabelId = "about-1-challenge-label";
  const offerTitleId = "about-1-offer-title";
  const offerDescId = "about-1-offer-desc";
  const offerStoryId = "about-1-offer-story";
  const layout = canvasToLayoutShape(canvas);

  return (
    <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12 pb-24">
      <div
        className={`mt-20 @lg:mt-32 border-t border-[var(--color-border-default)] ${paddingYClass(paddingY)}`}
      >
        <div className="grid grid-cols-1 @md:grid-cols-12 gap-8 @lg:gap-16">
          <div className="@md:col-span-4 flex flex-col items-start gap-2">
            <OS2CanvasText
              id={challengeLabelId}
              canvas={canvas}
              as="span"
              defaultText={defaults.challengeLabel}
              className="text-xs uppercase tracking-widest text-[var(--color-text-muted)] block"
              resizable={false}
            />
            <OS2CanvasText
              id={offerTitleId}
              canvas={canvas}
              as="h3"
              defaultText={defaults.offerTitle}
              className="text-3xl @lg:text-4xl text-[var(--color-text-primary)] tracking-tight leading-tight block"
              resizable={true}
              minWidth={150}
            />
          </div>

          <div className="@md:col-span-8 flex flex-col items-start gap-6">
            <OS2CanvasText
              id={offerDescId}
              canvas={canvas}
              as="p"
              defaultText={defaults.offerDesc}
              className="text-xl @lg:text-2xl text-[var(--color-text-primary)] leading-relaxed tracking-tight block"
              resizable={true}
              minWidth={250}
              maxWidth={800}
            />
            <OS2CanvasText
              id={offerStoryId}
              canvas={canvas}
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

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[challengeLabelId, offerTitleId, offerDescId, offerStoryId]}
        />
      )}
    </div>
  );
}
