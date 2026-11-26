"use client";
import React, { useState, useEffect, useRef } from "react";
import { ArrowRightIcon, ShoppingBagIcon } from "@/src/components/icons";
import EditableText from "@/src/builder/EditableText";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import EditableButton from "@/src/builder/utils/EditableButton";

import CanvasSectionWrapper from "@/src/builder/CanvasSectionWrapper";
import {
  normalizeBackgroundAnimation,
  paddingYClass,
} from "../../shared/layoutUtils";
import {
  renderOverlay,
  type OverlayType,
} from "../../shared/overlayPresets";
import { PublicHeroProps } from "../../storefront/sections/HeroUI";
import { DESIGN_WIDTH, HERO_TYPE_SCALE } from "../../shared/designConstants";


const ALIGN_MAP = {
  start: {
    mobile: {
      container: "items-start text-left",
      button: "items-start",
      margin: "mr-auto",
    },
    desktop: {
      container: "@md:items-start @md:text-left",
      button: "@md:items-center @md:justify-start",
      margin: "@md:mr-auto",
    },
  },
  left: {
    mobile: {
      container: "items-start text-left",
      button: "items-start",
      margin: "mr-auto",
    },
    desktop: {
      container: "@md:items-start @md:text-left",
      button: "@md:items-center @md:justify-start",
      margin: "@md:mr-auto",
    },
  },
  center: {
    mobile: {
      container: "items-center text-center",
      button: "items-center",
      margin: "mx-auto",
    },
    desktop: {
      container: "@md:items-center @md:text-center",
      button: "@md:items-center @md:justify-center",
      margin: "@md:mx-auto",
    },
  },
  right: {
    mobile: {
      container: "items-end text-right",
      button: "items-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "@md:items-end @md:text-right",
      button: "@md:items-center @md:justify-end",
      margin: "@md:ml-auto",
    },
  },
  end: {
    mobile: {
      container: "items-end text-right",
      button: "items-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "@md:items-end @md:text-right",
      button: "@md:items-center @md:justify-end",
      margin: "@md:ml-auto",
    },
  },
};

const EMPTY_PROPS = {};

function useDesignFrameScale() {
  const viewportRef = useRef<HTMLDivElement>(null);
  return { viewportRef };
}

const HeroCanvas = ({
  height = "h-[85vh] min-h-[500px]",
  headline = "Elevate Your Lifestyle",
  subheading = "Experience the perfect blend of style and quality with our curated essentials.",
  buttonOne = "Shop Collection",
  buttonTwo = "Learn More",
  backgroundImage = "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
  position = "left",
  headingTextColor = "#f8fafc",
  subheadingTextColor = "#cbd5e1",
  accentGradient = "from-[#f97316] to-[#ea580c]",
  overlayStyle = "frosted-glass",
}: PublicHeroProps) => {
  const sectionId = "hero-1";

  // Pulling store state and props for the editor
  const storeProps = useBuilderStore(
    (state) => state.sectionProps[sectionId] || EMPTY_PROPS,
  );
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const buttonBackgrounds = useBuilderStore((state) => state.buttonBackgrounds);

  // Position parsing identical to UI
  const rawPosition = storeProps.position || position;
  const posConfig =
    typeof rawPosition === "string" ? { desktop: rawPosition } : rawPosition;
  const dPos = (posConfig.desktop as keyof typeof ALIGN_MAP) || "left";
  const mPos = (posConfig.mobile as keyof typeof ALIGN_MAP) || dPos;

  // The design frame maps editor size to the output frame exactly; text scales
  // with the design width, never the viewport.
  const { viewportRef } = useDesignFrameScale();

  // Styling alignments
  const containerAlign = `${ALIGN_MAP[mPos].mobile.container} ${ALIGN_MAP[dPos].desktop.container}`;
  const buttonAlign = `${ALIGN_MAP[mPos].mobile.button} ${ALIGN_MAP[dPos].desktop.button}`;

  // Property fallbacks to sync live edits instantly in canvas
  const activeOverlayStyle =
    (storeProps.overlayStyle as OverlayType) || overlayStyle;
  const hTextColor = storeProps.headingTextColor || headingTextColor;
  const hFont = storeProps.headingFontFamily || "var(--font-heading, inherit)";
  const sTextColor = storeProps.subheadingTextColor || subheadingTextColor;
  const sFont = storeProps.subheadingFontFamily || "var(--font-body, inherit)";
  const b1Bg = storeProps.buttonOneBgColor;
  const b1Color = storeProps.buttonOneTextColor || "#ffffff";
  const b2Bg = storeProps.buttonTwoBgColor;
  const b2Color = storeProps.buttonTwoTextColor || "#ffffff";
  const hasB1Bg = Boolean(buttonBackgrounds?.["hero-1-button-1"] || b1Bg);
  const hasB2Bg = Boolean(buttonBackgrounds?.["hero-1-button-2"] || b2Bg);

  const images =
    Array.isArray(storeProps.backgroundImages) &&
    storeProps.backgroundImages.length > 0
      ? storeProps.backgroundImages
      : storeProps.backgroundImage
        ? [storeProps.backgroundImage]
        : [backgroundImage];
  const animationStyle = normalizeBackgroundAnimation(
    storeProps.backgroundAnimation,
    "crossfade",
  );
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
    <CanvasSectionWrapper sectionId={sectionId} pageId="home">
      <section
        className={`relative w-full ${storeProps.height || height} overflow-hidden @container ${
          images.length > 0
            ? "bg-black text-white"
            : "bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
        }`}
      >
        <div className="absolute inset-0 z-0 pointer-events-none">
          {images.length > 0 && (
            <div className="absolute inset-0 bg-black">
              {images.map((img: string, idx: number) => {
                const isActive = idx === safeIndex;
                const isKenBurns = animationStyle === "ken-burns";
                return (
                  <img
                    key={idx}
                    src={img}
                    alt={`Hero ${idx}`}
                    className="absolute inset-0 object-cover w-full h-full transform-gpu"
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
            </div>
          )}
          {renderOverlay(activeOverlayStyle, {
            accentGradient,
            opacity: storeProps.overlayOpacity,
          })}
        </div>

      <div
        ref={viewportRef}
        className="relative z-20 h-full w-full flex items-center justify-center overflow-hidden"
      >
        {/* DESIGN FRAME: fills up to the 1920px design width without scaling, so
            heading size stays constant across viewport widths. No horizontal
            padding here — the storefront's design frame has none either, and
            container-query units (cqw) resolve against the content box, so any
            padding would shrink the design width and make fonts smaller than
            the storefront's below 1920px. */}
        <div
          className="@container flex flex-col justify-center"
          style={{
            width: "100%",
            maxWidth: DESIGN_WIDTH,
            flexShrink: 0,
          }}
        >
          {/* LAYOUT FRAME: The reference target for user dragged elements */}
          <div
            data-layout-frame="hero"
            className={`relative w-full max-w-[var(--layout-frame-width)] px-4 mx-auto flex flex-col justify-center ${paddingYClass(storeProps.paddingY)} ${containerAlign} transition-[padding] duration-300`}
          >
            <div className="max-w-3xl w-full">
              <div className={`mb-6 flex flex-col ${containerAlign}`}>
                <EditableText
                  id="hero-1-headline"
                  as="h1"
                  defaultText={headline}
                  className={HERO_TYPE_SCALE.headline}
                  style={{
                    color: hTextColor,
                    fontFamily: hFont,
                    fontWeight: "bold",
                  }}
                  resizable={true}
                  minWidth={200}
                  maxWidth={900}
                  selectionPaddingY={-4}
                />
              </div>
              <div className={`mb-[4rem] flex flex-col ${containerAlign}`}>
                <EditableText
                  id="hero-1-subheading"
                  as="p"
                  defaultText={subheading}
                  className={HERO_TYPE_SCALE.subheading}
                  style={{
                    color: sTextColor,
                    fontFamily: sFont,
                    fontWeight: "normal",
                  }}
                  resizable={true}
                  minWidth={150}
                  maxWidth={700}
                />
              </div>
              <div
                className={`flex flex-col @md:flex-row @md:flex-wrap gap-4 @md:gap-5 ${buttonAlign}`}
              >
                <EditableButton
                  id="hero-1-button-1"
                  defaultText={buttonOne}
                  defaultIconName="shopping-bag"
                  icon={<ShoppingBagIcon className="shrink-0 w-5 h-5" />}
                  iconPosition="left"
                  className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full text-white ${!hasB1Bg ? `bg-gradient-to-r ${accentGradient}` : ""} transition-[transform,box-shadow,background-color,color] duration-200 shadow-[0_0_20px_rgba(255,255,255,0.1)] pointer-events-auto`}
                  style={{
                    color: b1Color,
                    backgroundColor: b1Bg,
                    borderWidth:
                      storeProps.buttonOneBorderWidth,
                    borderStyle:
                      storeProps.buttonOneBorderWidth 
                        ? "solid"
                        : "none",
                    borderColor: "currentColor",
                    fontFamily:
                      storeProps.buttonOneFontFamily ||
                      "var(--font-body, inherit)",
                    fontWeight: "bold",
                  }}
                  resizable={true}
                  minWidth={120}
                  maxWidth={400}
                />
                <EditableButton
                  id="hero-1-button-2"
                  defaultText={buttonTwo}
                  defaultIconName="arrow-right"
                  icon={<ArrowRightIcon className="shrink-0 w-5 h-5" />}
                  iconPosition="right"
                  className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full text-white ${!hasB2Bg ? `bg-gradient-to-r ${accentGradient}` : ""} transition-[transform,box-shadow,background-color,color] duration-200 shadow-[0_0_20px_rgba(255,255,255,0.1)] pointer-events-auto`}
                  style={{
                    color: b2Color,
                    backgroundColor: b2Bg,
                    borderWidth:
                      storeProps.buttonTwoBorderWidth ,
                    borderStyle:
                      storeProps.buttonTwoBorderWidth
                        ? "solid"
                        : "none",
                    borderColor: "currentColor",
                    fontFamily:
                      storeProps.buttonTwoFontFamily ||
                      "var(--font-body, inherit)",
                    fontWeight: "bold",
                  }}
                  resizable={true}
                  minWidth={120}
                  maxWidth={400}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
    </CanvasSectionWrapper>
  );
};

export default HeroCanvas;
