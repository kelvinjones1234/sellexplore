"use client";
import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { ArrowRightIcon, ShoppingBagIcon } from "@/src/components/icons";
import EditableText from "@/src/builder/EditableText";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import EditableButton from "@/src/builder/utils/EditableButton";

import { OVERLAY_PRESETS, OverlayType, PublicHeroProps } from "../../storefront/sections/HeroUI";
import { DESIGN_WIDTH } from "../../shared/designConstants";


const ALIGN_MAP = {
  start: {
    mobile: {
      container: "items-start text-left",
      button: "justify-start",
      margin: "mr-auto",
    },
    desktop: {
      container: "@md:items-start @md:text-left",
      button: "@md:justify-start",
      margin: "@md:mr-auto",
    },
  },
  left: {
    mobile: {
      container: "items-start text-left",
      button: "justify-start",
      margin: "mr-auto",
    },
    desktop: {
      container: "@md:items-start @md:text-left",
      button: "@md:justify-start",
      margin: "@md:mr-auto",
    },
  },
  center: {
    mobile: {
      container: "items-center text-center",
      button: "justify-center",
      margin: "mx-auto",
    },
    desktop: {
      container: "@md:items-center @md:text-center",
      button: "@md:justify-center",
      margin: "@md:mx-auto",
    },
  },
  right: {
    mobile: {
      container: "items-end text-right",
      button: "justify-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "@md:items-end @md:text-right",
      button: "@md:justify-end",
      margin: "@md:ml-auto",
    },
  },
  end: {
    mobile: {
      container: "items-end text-right",
      button: "justify-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "@md:items-end @md:text-right",
      button: "@md:justify-end",
      margin: "@md:ml-auto",
    },
  },
};

const EMPTY_PROPS = {};

function useDesignFrameScale(baseWidth: number) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [isDesktop, setIsDesktop] = useState(true);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    // Desktop vs mobile is driven by the layout container (the canvas pre-sizes
    // it to the device design width), NOT the window — so the editor's mobile
    // simulator collapses the hero exactly like a phone. Aligned to the
    // `@md`=768 container-query breakpoint the alignment classes switch on.
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (!width) return;
      setIsDesktop(width >= 768);
      setScale(Math.min(width / baseWidth, 1));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [baseWidth]);

  return { viewportRef, scale, isDesktop };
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

  // Position parsing identical to UI
  const rawPosition = storeProps.position || position;
  const posConfig =
    typeof rawPosition === "string" ? { desktop: rawPosition } : rawPosition;
  const dPos = (posConfig.desktop as keyof typeof ALIGN_MAP) || "left";
  const mPos = (posConfig.mobile as keyof typeof ALIGN_MAP) || dPos;

  // The critical scaling hook to map editor size exactly to output bounds
  const { viewportRef, scale, isDesktop } =
    useDesignFrameScale(DESIGN_WIDTH);

  // Styling alignments
  const containerAlign = `${ALIGN_MAP[mPos].mobile.container} ${ALIGN_MAP[dPos].desktop.container}`;
  const buttonAlign = `${ALIGN_MAP[mPos].mobile.button} ${ALIGN_MAP[dPos].desktop.button}`;
  const textMargin = `${ALIGN_MAP[mPos].mobile.margin} ${ALIGN_MAP[dPos].desktop.margin}`;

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

  const images =
    storeProps.backgroundImages ||
    (storeProps.backgroundImage
      ? [storeProps.backgroundImage]
      : [backgroundImage]);
  const animationStyle = storeProps.backgroundAnimation || "crossfade";
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(
      () => setCurrentIndex((prev) => (prev + 1) % images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  return (
    <section
      onClick={(e) => {
        e.stopPropagation();
        setSelectedSectionId(sectionId);
        setSelectedBlockId(null);
        setIsEditingText(false);
      }}
      className={`relative w-full ${storeProps.height || height} overflow-hidden @container cursor-pointer transition-all ${
        images.length > 0
          ? "bg-black text-white"
          : "bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
      } ${selectedSectionId === sectionId ? "ring-2 ring-blue-500 ring-inset" : ""}`}
    >
      <div className="absolute inset-0 z-0 pointer-events-none">
        {images.length > 0 && (
          <div className="absolute inset-0 bg-black">
            {images.map((img: string, idx: number) => {
              const isActive = idx === currentIndex;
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
        {activeOverlayStyle === "accent-glow"
          ? OVERLAY_PRESETS["accent-glow"](accentGradient)
          : OVERLAY_PRESETS[activeOverlayStyle!]}
      </div>

      <div
        ref={viewportRef}
        className="relative z-20 h-full w-full flex items-center justify-center overflow-hidden"
      >
        {/* DESIGN FRAME: 1200px scaled box for accurate desktop wrapping logic.
            Injected px-4/@md:px-8 horizontal padding so the canvas hero mirrors
            the live storefront (which centers this frame inside a wider
            viewport, giving the heading breathing room from the section edges). */}
        <div
          className="@container flex flex-col justify-center px-4 @md:px-8"
          style={
            isDesktop
              ? {
                  width: DESIGN_WIDTH,
                  flexShrink: 0,
                  transform: `scale(${scale})`,
                }
              : { width: "100%" }
          }
        >
          {/* LAYOUT FRAME: The reference target for user dragged elements */}
          <div
            data-layout-frame="hero"
            className={`relative w-full max-w-[var(--layout-frame-width)] px-4 mx-auto flex flex-col justify-center ${containerAlign} transition-all duration-300`}
          >
            <div className="max-w-3xl w-full">
              <div className="mb-6">
                <EditableText
                  id="hero-1-headline"
                  as="h1"
                  defaultText={headline}
                  className="text-5xl @md:text-7xl @lg:text-8xl tracking-tight leading-tight"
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
              <div className="mb-[4rem]">
                <EditableText
                  id="hero-1-subheading"
                  as="p"
                  defaultText={subheading}
                  className={`text-lg @md:text-xl leading-relaxed ${textMargin}`}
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
                className={`flex flex-wrap gap-5 ${buttonAlign} transition-all duration-300`}
              >
                <EditableButton
                  id="hero-1-button-1"
                  defaultText={buttonOne}
                  icon={<ShoppingBagIcon className="shrink-0 w-5 h-5" />}
                  iconPosition="left"
                  className={`flex items-center gap-2 px-10 py-4 rounded-full text-white ${!b1Bg ? `bg-gradient-to-r ${accentGradient}` : ""} transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] pointer-events-auto`}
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
                  maxWidth={300}
                />
                <EditableButton
                  id="hero-1-button-2"
                  defaultText={buttonTwo}
                  icon={<ArrowRightIcon className="shrink-0 w-5 h-5" />}
                  iconPosition="right"
                  className={`flex items-center gap-2 px-10 py-4 rounded-full text-white ${!b2Bg ? `bg-gradient-to-r ${accentGradient}` : ""} transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] pointer-events-auto`}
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
                  maxWidth={300}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroCanvas;
