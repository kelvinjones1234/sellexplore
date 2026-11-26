"use client";

import React, { useEffect, useState } from "react";
import {
  masonryColsClass,
  MobileLayoutStyles,
  normalizeBackgroundAnimation,
  paddingYClass,
  resolveElementStyles,
} from "@/src/storefront-core/layout-utils";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import {
  ABOUT_MASONRY_IMAGES,
  DEFAULT_ABOUT_HERO_IMAGE,
  resolveAboutDefaults,
} from "@/src/templates/default-template/shared/about-defaults";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";

interface AboutUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  storeData?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  customLayout?: any;
}

function GalleryCardUI({
  defaultImg,
  aspect,
  cardProps,
}: {
  defaultImg: string;
  aspect: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  cardProps: Record<string, any>;
}) {
  const images =
    Array.isArray(cardProps.backgroundImages) &&
    cardProps.backgroundImages.length > 0
      ? (cardProps.backgroundImages as string[])
      : cardProps.backgroundImage
        ? [cardProps.backgroundImage as string]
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

  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  return (
    <div
      className={`relative break-inside-avoid w-full overflow-hidden group rounded-[var(--radius-storefront,12px)] ${aspect}`}
    >
      <div className="relative w-full h-full bg-[#f1f5f9]">
        {images.map((img: string, idx: number) => {
          const isActive = idx === currentIndex;
          const isKenBurns = animationStyle === "ken-burns";
          const isAnimated = images.length > 1 || isKenBurns;

          let className =
            "absolute inset-0 object-cover w-full h-full transform-gpu ";
          const inlineStyle: React.CSSProperties = { zIndex: isActive ? 1 : 0 };

          if (isAnimated) {
            inlineStyle.opacity = isActive ? 1 : 0;
            inlineStyle.transform =
              isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
            inlineStyle.transition = `opacity 1s ease-in-out, transform ${isKenBurns ? "6s ease-out" : "0s"}`;
          } else {
            className += "transition-transform duration-700 group-hover:scale-105";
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

export default function AboutUI({ storeData, customLayout }: AboutUIProps) {
  const storeName = storeData?.store_name || storeData?.name || "";
  const layout = customLayout || {};
  const sectionProps = layout.sectionProps || {};

  const defaults = resolveAboutDefaults(storeName);

  const heroSectionId = "about-1";
  const heroProps = sectionProps[heroSectionId] || {};
  const galleryProps = sectionProps["about-gallery"] || {};
  const offerProps = sectionProps["about-offer"] || {};

  const heroHidden = Boolean(heroProps.hidden);
  const galleryHidden = Boolean(galleryProps.hidden);
  const offerHidden = Boolean(offerProps.hidden);

  const heroImages: string[] =
    Array.isArray(heroProps.backgroundImages) &&
    heroProps.backgroundImages.length > 0
      ? heroProps.backgroundImages
      : heroProps.backgroundImage
        ? [heroProps.backgroundImage]
        : [DEFAULT_ABOUT_HERO_IMAGE];

  const heroAnimation = normalizeBackgroundAnimation(
    heroProps.backgroundAnimation,
    "crossfade",
  );
  const activeOverlay =
    (heroProps.overlayStyle as string | undefined) || "frosted-glass";
  const heroOverlayOpacity =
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

  const resolvedTitle = useResolvedContent(
    layout,
    `${heroSectionId}-title`,
    defaults.title,
  );
  const resolvedIntro = useResolvedContent(
    layout,
    `${heroSectionId}-intro`,
    defaults.intro,
  );
  const resolvedChallengeLabel = useResolvedContent(
    layout,
    `${heroSectionId}-challenge-label`,
    defaults.challengeLabel,
  );
  const resolvedOfferTitle = useResolvedContent(
    layout,
    `${heroSectionId}-offer-title`,
    defaults.offerTitle,
  );
  const resolvedOfferDesc = useResolvedContent(
    layout,
    `${heroSectionId}-offer-desc`,
    defaults.offerDesc,
  );
  const resolvedOfferStory = useResolvedContent(
    layout,
    `${heroSectionId}-offer-story`,
    defaults.offerStory,
  );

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

  const { ref: titleRef, style: titleStyle } = useScaledTextStyle(
    layout,
    `${heroSectionId}-title`,
    styles.title,
  );
  const { ref: introRef, style: introStyle } = useScaledTextStyle(
    layout,
    `${heroSectionId}-intro`,
    styles.intro,
  );
  const { ref: challengeLabelRef, style: challengeLabelStyle } =
    useScaledTextStyle(
      layout,
      `${heroSectionId}-challenge-label`,
      styles.challengeLabel,
    );
  const { ref: offerTitleRef, style: offerTitleStyle } = useScaledTextStyle(
    layout,
    `${heroSectionId}-offer-title`,
    styles.offerTitle,
  );
  const { ref: offerDescRef, style: offerDescStyle } = useScaledTextStyle(
    layout,
    `${heroSectionId}-offer-desc`,
    styles.offerDesc,
  );
  const { ref: offerStoryRef, style: offerStoryStyle } = useScaledTextStyle(
    layout,
    `${heroSectionId}-offer-story`,
    styles.offerStory,
  );

  const galleryCols = Number(galleryProps.columns ?? 4);

  return (
    <div className="@container pb-24">
      {/* ────── 1. HERO + INTRO ────── */}
      {!heroHidden && (
        <>
          <div
            className={`relative w-full ${heroHeight} flex items-center justify-center overflow-hidden bg-[var(--color-bg-secondary)]`}
          >
            {heroImages.map((img, idx) => {
              const isActive = idx === heroIndex;
              const isKenBurns = heroAnimation === "ken-burns";
              return (
                <img
                  key={idx}
                  src={img}
                  alt={`About Hero ${idx + 1}`}
                  className="absolute inset-0 w-full h-full object-cover transform-gpu"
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
            {renderOverlay(activeOverlay, {
              accentGradient:
                "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
              opacity: heroOverlayOpacity,
            })}
            <h1
              data-layout-node={`${heroSectionId}-title`}
              ref={titleRef}
              className="relative z-20 max-w-[800px] text-center px-4 mt-12 @md:mt-16 text-4xl @md:text-5xl @lg:text-7xl text-white tracking-tight drop-shadow-md"
              style={titleStyle}
            >
              {resolvedTitle}
            </h1>
          </div>

          <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12 pt-12 @lg:pt-20">
            <div className="max-w-3xl mb-12 @lg:mb-16">
              <DecoupledNode
                hidden={Boolean(layout?.isHidden?.[`${heroSectionId}-intro`])}
                display="block"
                placeholder={
                  <h2
                    className="text-2xl @md:text-3xl @lg:text-4xl text-[var(--color-text-primary)] leading-snug @lg:leading-tight tracking-tight"
                    style={{
                      fontFamily: introStyle.fontFamily,
                      fontWeight: introStyle.fontWeight,
                      fontStyle: introStyle.fontStyle,
                      textTransform: introStyle.textTransform,
                      lineHeight: introStyle.lineHeight,
                      letterSpacing: introStyle.letterSpacing,
                      fontSize: introStyle.fontSize,
                    }}
                  >
                    {resolvedIntro || "\u00A0"}
                  </h2>
                }
              >
                <h2
                  data-layout-node={`${heroSectionId}-intro`}
                  ref={introRef}
                  className="text-2xl @md:text-3xl @lg:text-4xl text-[var(--color-text-primary)] leading-snug @lg:leading-tight tracking-tight"
                  style={{
                    ...introStyle,
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: introStyle.width ?? "100%",
                    minHeight: introStyle.height,
                    margin: 0,
                  }}
                >
                  {resolvedIntro}
                </h2>
              </DecoupledNode>
            </div>
          </div>
        </>
      )}

      {/* ────── 2. MAIN CONTENT ────── */}
      <div className="max-w-[1200px] mx-auto px-4 @sm:px-8 @lg:px-12">
        {!galleryHidden && (
          <div
            className={`${masonryColsClass(galleryCols)} gap-4 @lg:gap-6 space-y-4 @lg:space-y-6`}
          >
            {ABOUT_MASONRY_IMAGES.map((img, idx) => (
              <GalleryCardUI
                key={idx}
                defaultImg={img.src}
                aspect={img.aspect}
                cardProps={sectionProps[`about-gallery-${idx}`] || {}}
              />
            ))}
          </div>
        )}

        {!offerHidden && (
          <div
            className={`mt-20 @lg:mt-32 border-t border-[var(--color-border-default)] ${paddingYClass(offerProps.paddingY)}`}
          >
            <div className="grid grid-cols-1 @md:grid-cols-12 gap-8 @lg:gap-16">
              <div className="@md:col-span-4 flex flex-col gap-2">
                <DecoupledNode
                  hidden={Boolean(
                    layout?.isHidden?.[`${heroSectionId}-challenge-label`],
                  )}
                  display="block"
                  placeholder={
                    <span
                      className="text-xs uppercase tracking-widest text-[var(--color-text-muted)] block"
                      style={{
                        fontFamily: challengeLabelStyle.fontFamily,
                        fontWeight: challengeLabelStyle.fontWeight,
                        fontStyle: challengeLabelStyle.fontStyle,
                        textTransform: challengeLabelStyle.textTransform,
                        lineHeight: challengeLabelStyle.lineHeight,
                        letterSpacing: challengeLabelStyle.letterSpacing,
                        fontSize: challengeLabelStyle.fontSize,
                      }}
                    >
                      {resolvedChallengeLabel || "\u00A0"}
                    </span>
                  }
                >
                  <span
                    data-layout-node={`${heroSectionId}-challenge-label`}
                    ref={challengeLabelRef}
                    className="text-xs uppercase tracking-widest text-[var(--color-text-muted)] block"
                    style={{
                      ...challengeLabelStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: challengeLabelStyle.width ?? "100%",
                      minHeight: challengeLabelStyle.height,
                      margin: 0,
                    }}
                  >
                    {resolvedChallengeLabel}
                  </span>
                </DecoupledNode>
                <DecoupledNode
                  hidden={Boolean(
                    layout?.isHidden?.[`${heroSectionId}-offer-title`],
                  )}
                  display="block"
                  placeholder={
                    <h3
                      className="text-3xl @lg:text-4xl text-[var(--color-text-primary)] tracking-tight leading-tight"
                      style={{
                        fontFamily: offerTitleStyle.fontFamily,
                        fontWeight: offerTitleStyle.fontWeight,
                        fontStyle: offerTitleStyle.fontStyle,
                        textTransform: offerTitleStyle.textTransform,
                        lineHeight: offerTitleStyle.lineHeight,
                        letterSpacing: offerTitleStyle.letterSpacing,
                        fontSize: offerTitleStyle.fontSize,
                      }}
                    >
                      {resolvedOfferTitle || "\u00A0"}
                    </h3>
                  }
                >
                  <h3
                    data-layout-node={`${heroSectionId}-offer-title`}
                    ref={offerTitleRef}
                    className="text-3xl @lg:text-4xl text-[var(--color-text-primary)] tracking-tight leading-tight"
                    style={{
                      ...offerTitleStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: offerTitleStyle.width ?? "100%",
                      minHeight: offerTitleStyle.height,
                      margin: 0,
                    }}
                  >
                    {resolvedOfferTitle}
                  </h3>
                </DecoupledNode>
              </div>

              <div className="@md:col-span-8 flex flex-col gap-6">
                <DecoupledNode
                  hidden={Boolean(
                    layout?.isHidden?.[`${heroSectionId}-offer-desc`],
                  )}
                  display="block"
                  placeholder={
                    <p
                      className="text-xl @lg:text-2xl text-[var(--color-text-primary)] leading-relaxed tracking-tight"
                      style={{
                        fontFamily: offerDescStyle.fontFamily,
                        fontWeight: offerDescStyle.fontWeight,
                        fontStyle: offerDescStyle.fontStyle,
                        textTransform: offerDescStyle.textTransform,
                        lineHeight: offerDescStyle.lineHeight,
                        letterSpacing: offerDescStyle.letterSpacing,
                        fontSize: offerDescStyle.fontSize,
                      }}
                    >
                      {resolvedOfferDesc || "\u00A0"}
                    </p>
                  }
                >
                  <p
                    data-layout-node={`${heroSectionId}-offer-desc`}
                    ref={offerDescRef}
                    className="text-xl @lg:text-2xl text-[var(--color-text-primary)] leading-relaxed tracking-tight"
                    style={{
                      ...offerDescStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: offerDescStyle.width ?? "100%",
                      minHeight: offerDescStyle.height,
                      margin: 0,
                    }}
                  >
                    {resolvedOfferDesc}
                  </p>
                </DecoupledNode>
                <DecoupledNode
                  hidden={Boolean(
                    layout?.isHidden?.[`${heroSectionId}-offer-story`],
                  )}
                  display="block"
                  wrapperClassName="max-w-3xl"
                  placeholder={
                    <p
                      className="text-sm @lg:text-base text-[var(--color-text-secondary)] leading-loose"
                      style={{
                        fontFamily: offerStoryStyle.fontFamily,
                        fontWeight: offerStoryStyle.fontWeight,
                        fontStyle: offerStoryStyle.fontStyle,
                        textTransform: offerStoryStyle.textTransform,
                        lineHeight: offerStoryStyle.lineHeight,
                        letterSpacing: offerStoryStyle.letterSpacing,
                        fontSize: offerStoryStyle.fontSize,
                      }}
                    >
                      {resolvedOfferStory || "\u00A0"}
                    </p>
                  }
                >
                  <p
                    data-layout-node={`${heroSectionId}-offer-story`}
                    ref={offerStoryRef}
                    className="text-sm @lg:text-base text-[var(--color-text-secondary)] leading-loose"
                    style={{
                      ...offerStoryStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: offerStoryStyle.width ?? "100%",
                      minHeight: offerStoryStyle.height,
                      margin: 0,
                    }}
                  >
                    {resolvedOfferStory}
                  </p>
                </DecoupledNode>
              </div>
            </div>
          </div>
        )}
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
