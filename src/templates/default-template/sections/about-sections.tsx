"use client";

import React, { useEffect, useState } from "react";
import {
  masonryColsClass,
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
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2EditableImage,
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type {
  OS2Scope,
  OS2SectionRenderProps,
} from "@/src/templates/os2.types";
import {
  ABOUT_MASONRY_IMAGES,
  DEFAULT_ABOUT_HERO_IMAGE,
  resolveAboutDefaults,
} from "../shared/about-defaults";

function GalleryCard({
  id,
  scope,
  parentSectionId,
  cardLabel,
  defaultImg,
  aspect,
  cardProps,
}: {
  id: string;
  scope: OS2Scope;
  parentSectionId: string;
  cardLabel: string;
  defaultImg: string;
  aspect: string;
  cardProps: Record<string, unknown>;
}) {
  const editor = useOS2Editor();
  const isDesignMode = editor.isDesignMode;
  const isSelected = isDesignMode && editor.selectedSubSectionId === id;
  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId: parentSectionId,
      subSectionId: id,
      settingKey: "backgroundImages",
      label: cardLabel,
      mode: "multi",
      maxImages: 3,
      allowAnimation: true,
      fallbackUrl: defaultImg,
    });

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
  const cardOverlay = extractOverlayProps(cardProps, {
    defaultStyle: "none",
    defaultOpacity: 50,
    defaultDirection: "to-t",
  });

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
      data-os2-image-trigger={isDesignMode ? "true" : undefined}
      onClick={isDesignMode ? (e) => openImageEditor(e, false) : undefined}
      className={`group/os2img relative break-inside-avoid w-full overflow-hidden group rounded-[var(--radius-storefront,12px)] transition-[box-shadow] duration-200 ${aspect} ${
        isDesignMode
          ? isSelected || isActiveImageTarget
            ? "ring-2 ring-[#BC5633] ring-inset cursor-pointer"
            : "hover:ring-1 hover:ring-[#BC5633] cursor-pointer"
          : ""
      }`}
    >
      {isDesignMode && (
        <OS2ImageEditBadge
          position="top-right"
          hasImage={images.length > 0}
          isActive={isActiveImageTarget}
          visible={isSelected}
          invScale={invScale}
          onClick={(e) => openImageEditor(e, false)}
        />
      )}
      <div className="relative w-full h-full bg-[#f1f5f9] pointer-events-none">
        {images.map((img, idx) => {
          const isActive = idx === safeIndex;
          const isKenBurns = animationStyle === "ken-burns";
          const isAnimated = images.length > 1 || isKenBurns;

          let imgClass = "absolute inset-0 object-cover w-full h-full ";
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
            imgClass += `transition-transform duration-700 ${
              !isSelected ? "group-hover:scale-105" : ""
            }`;
          }

          return (
            <img
              key={`${img}-${idx}`}
              src={img}
              alt={`Gallery ${idx + 1}`}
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
  );
}

export function AboutHeroSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  isDesignMode,
}: OS2SectionRenderProps) {
  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      settingKey: "backgroundImages",
      label: "About Hero Background",
      mode: "multi",
      maxImages: 3,
      allowAnimation: true,
      fallbackUrl: DEFAULT_ABOUT_HERO_IMAGE,
    });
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
  const heroOverlay = extractOverlayProps(settings, {
    defaultStyle: "frosted-glass",
    defaultOpacity: 55,
    defaultBlur: 8,
  });
  const heroHeight =
    (settings.height as string | undefined) ||
    "h-[35vh] min-h-[300px] @lg:h-[45vh]";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--color-bg-primary)";
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showIntro = settings.showIntro !== false;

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
    <div className="@container w-full" style={{ backgroundColor: bgColor }}>
      <div
        data-os2-image-trigger={isDesignMode ? "true" : undefined}
        onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
        className={`group/os2img relative w-full ${heroHeight} flex items-center justify-center overflow-hidden bg-[var(--color-bg-secondary)] ${
          isDesignMode ? "cursor-pointer" : ""
        } ${isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""}`}
      >
        {isDesignMode && (
          <OS2ImageEditBadge
            position="top-right"
            hasImage={heroImages.length > 0}
            isActive={isActiveImageTarget}
            invScale={invScale}
            onClick={(e) => openImageEditor(e, false)}
          />
        )}
        {heroImages.map((img, idx) => {
          const isActive = idx === safeHeroIndex;
          const isKenBurns = heroAnimation === "ken-burns";
          return (
            <img
              key={`${img}-${idx}`}
              src={img}
              alt={`About Hero ${idx + 1}`}
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{
                opacity: isActive ? 1 : 0,
                ...(isKenBurns
                  ? {
                      transform: isActive ? "scale(1.1)" : "scale(1)",
                      transition: "opacity 1s ease-in-out, transform 6s ease-out",
                    }
                  : {
                      transition: "opacity 1s ease-in-out",
                    }),
                zIndex: isActive ? 1 : 0,
              }}
            />
          );
        })}

        {renderOverlay(heroOverlay, {
          brandColor: "var(--color-brand-primary, #BC5633)",
        })}

        <div className="relative z-20 w-full px-4 mt-12 @md:mt-16 flex justify-center min-w-0">
          <OS2CanvasText
            id={titleId}
            canvas={canvas}
            as="h1"
            defaultText={defaults.title}
            className="text-4xl @md:text-5xl @lg:text-7xl text-white tracking-tight drop-shadow-md text-center break-words max-w-full"
            resizable={true}
            minWidth={200}
            maxWidth={800}
          />
        </div>
      </div>

      {showIntro && (
        <div
          className={`max-w-[var(--os2-container-max,1200px)] mx-auto px-4 @sm:px-8 @lg:px-12 ${paddingYClass(paddingY)} pointer-events-auto`}
        >
          <div className="max-w-3xl min-w-0">
            <OS2CanvasText
              id={introId}
              canvas={canvas}
              as="h2"
              defaultText={defaults.intro}
              className="text-2xl @md:text-3xl @lg:text-4xl text-[var(--color-text-primary)] leading-snug @lg:leading-tight tracking-tight block break-words"
              resizable={true}
              minWidth={300}
              maxWidth={900}
            />
          </div>
        </div>
      )}

      {!isDesignMode && <MobileLayoutStyles layout={layout} ids={[titleId, introId]} />}
    </div>
  );
}

export function AboutGallerySection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  canvas,
  isDesignMode,
}: OS2SectionRenderProps) {
  const editor = useOS2Editor();
  const galleryCols = Number(settings.columns ?? 4);
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--color-bg-primary)";

  const activeBlocks = (blockOrder ?? [])
    .map((id) => ({ id, block: blocks?.[id] }))
    .filter((entry) => entry.block && !entry.block.disabled);

  return (
    <div className="w-full" style={{ backgroundColor: bgColor }}>
      <div
        className={`max-w-[var(--os2-container-max,1200px)] mx-auto px-4 @sm:px-8 @lg:px-12 ${paddingYClass(paddingY)}`}
      >
        <div
          className={`${masonryColsClass(galleryCols)} gap-4 @lg:gap-6 space-y-4 @lg:space-y-6`}
        >
          {activeBlocks.length > 0
            ? activeBlocks.map(({ id, block }, idx) => {
                const imgUrl =
                  typeof block?.settings.imageUrl === "string"
                    ? block.settings.imageUrl.trim()
                    : "";
                const alt =
                  typeof block?.settings.alt === "string" && block.settings.alt
                    ? block.settings.alt
                    : `Gallery ${idx + 1}`;
                const aspect =
                  typeof block?.settings.aspect === "string" && block.settings.aspect
                    ? block.settings.aspect
                    : "aspect-[4/5]";
                return (
                  <OS2EditableImage
                    key={id}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={id}
                    settingKey="imageUrl"
                    label={`Gallery Image ${idx + 1}`}
                    src={imgUrl || ABOUT_MASONRY_IMAGES[idx % ABOUT_MASONRY_IMAGES.length].src}
                    alt={alt}
                    className={`break-inside-avoid w-full overflow-hidden rounded-[var(--radius-storefront,12px)] bg-[#f1f5f9] ${aspect}`}
                    imgClassName="w-full h-full object-cover"
                  />
                );
              })
            : ABOUT_MASONRY_IMAGES.map((img, idx) => {
                const cardId = `${sectionId}-${idx}`;
                const cardProps =
                  (isDesignMode
                    ? editor.activeSectionProps?.[cardId]
                    : canvas?.subSections?.[cardId]) ?? {};
                return (
                  <GalleryCard
                    key={cardId}
                    id={cardId}
                    scope={scope}
                    parentSectionId={sectionId}
                    cardLabel={`Gallery Image ${idx + 1}`}
                    defaultImg={img.src}
                    aspect={img.aspect}
                    cardProps={cardProps}
                  />
                );
              })}
        </div>
      </div>
    </div>
  );
}

export function AboutOfferSection({
  sectionId,
  settings,
  canvas,
  storeData,
  isDesignMode,
}: OS2SectionRenderProps) {
  const defaults = resolveAboutDefaults(storeData.store_name || "");
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--color-bg-primary)";
  const showTopBorder = settings.showTopBorder !== false;
  const showEyebrow = settings.showEyebrow !== false;

  const nodePrefix = sectionId === "about-offer" ? "about-1" : sectionId;
  const challengeLabelId = `${nodePrefix}-challenge-label`;
  const offerTitleId = `${nodePrefix}-offer-title`;
  const offerDescId = `${nodePrefix}-offer-desc`;
  const offerStoryId = `${nodePrefix}-offer-story`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <div className="w-full" style={{ backgroundColor: bgColor }}>
      <div className="max-w-[var(--os2-container-max,1200px)] mx-auto px-4 @sm:px-8 @lg:px-12 pb-24">
        <div
          className={`mt-12 @lg:mt-20 ${
            showTopBorder ? "border-t border-[var(--color-border-default)]" : ""
          } ${paddingYClass(paddingY)}`}
        >
          <div className="grid grid-cols-1 @md:grid-cols-12 gap-8 @lg:gap-16">
            <div className="@md:col-span-4 flex flex-col items-start gap-2 min-w-0">
              {showEyebrow && (
                <OS2CanvasText
                  id={challengeLabelId}
                  canvas={canvas}
                  as="span"
                  defaultText={defaults.challengeLabel}
                  className="text-xs uppercase tracking-widest text-[var(--color-text-muted)] block break-words"
                  resizable={false}
                />
              )}
            <OS2CanvasText
              id={offerTitleId}
              canvas={canvas}
              as="h3"
              defaultText={defaults.offerTitle}
              className="text-3xl @lg:text-4xl text-[var(--color-text-primary)] tracking-tight leading-tight block break-words w-full"
              resizable={true}
              minWidth={150}
            />
          </div>

          <div className="@md:col-span-8 flex flex-col items-start gap-6 min-w-0">
            <OS2CanvasText
              id={offerDescId}
              canvas={canvas}
              as="p"
              defaultText={defaults.offerDesc}
              className="text-xl @lg:text-2xl text-[var(--color-text-primary)] leading-relaxed tracking-tight block break-words w-full"
              resizable={true}
              minWidth={250}
              maxWidth={800}
            />
            <OS2CanvasText
              id={offerStoryId}
              canvas={canvas}
              as="p"
              defaultText={defaults.offerStory}
              className="text-sm @lg:text-base text-[var(--color-text-secondary)] leading-loose max-w-3xl block break-words w-full"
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
    </div>
  );
}
