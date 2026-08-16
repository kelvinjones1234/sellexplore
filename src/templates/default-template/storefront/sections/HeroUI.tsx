"use client";

import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { ArrowRightIcon, ShoppingBagIcon } from "@/src/components/icons";
import Link from "next/link";
import {
  resolveElementStyles,
  resolveContent,
  hasElementSpatialData,
  MobileLayoutStyles,
} from "../../shared/layoutUtils";
import { useScaledTextStyle } from "../../shared/useScaledTextStyle";
import { DESIGN_WIDTH } from "../../shared/designConstants";



export const OVERLAY_PRESETS = {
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

export type OverlayType = keyof typeof OVERLAY_PRESETS;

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

export interface PublicHeroProps {
  layout?: any;
  height?: string;
  headline?: string;
  subheading?: string;
  buttonOne?: string;
  buttonTwo?: string;
  buttonOneLink?: string;
  buttonTwoLink?: string;
  backgroundImage?: string;
  backgroundImages?: string[];
  backgroundAnimation?: "none" | "crossfade" | "ken-burns";
  position?:
    | "start"
    | "center"
    | "end"
    | "left"
    | "right"
    | { desktop: string; mobile: string };
  headingTextColor?: string;
  subheadingTextColor?: string;
  accentGradient?: string;
  overlayStyle?: OverlayType;
  headingFontFamily?: string;
  subheadingFontFamily?: string;
  buttonOneTextColor?: string;
  buttonOneFontFamily?: string;
  buttonOneBgColor?: string;
  buttonOneBorderWidth?: string;
  buttonTwoTextColor?: string;
  buttonTwoFontFamily?: string;
  buttonTwoBgColor?: string;
  buttonTwoBorderWidth?: string;
}

function useDesignFrameScale(baseWidth: number) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [isDesktop, setIsDesktop] = useState(true);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    // Desktop vs mobile is driven by the layout container (the canvas pre-sizes
    // it to the device design width), NOT the window — so the editor's mobile
    // simulator collapses the hero exactly like a phone, and the 641px window
    // check that used to leak into it is gone. Aligned to the `@md`=768
    // container-query breakpoint that the alignment classes switch on.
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

export default function HeroUI({
  layout,
  height = "h-[85vh] min-h-[500px]",
  headline = "Elevate Your Lifestyle",
  subheading = "Experience the perfect blend of style and quality with our curated essentials.",
  buttonOne = "Shop Collection",
  buttonTwo = "Learn More",
  buttonOneLink = "/collections",
  buttonTwoLink = "/about",
  backgroundImage = "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
  backgroundImages,
  backgroundAnimation = "crossfade",
  position = "left",
  headingTextColor = "#f8fafc",
  subheadingTextColor = "#cbd5e1",
  accentGradient = "from-[#f97316] to-[#ea580c]",
  overlayStyle = "frosted-glass",
  headingFontFamily,
  subheadingFontFamily,
  buttonOneTextColor,
  buttonOneFontFamily,
  buttonOneBgColor,
  buttonOneBorderWidth,
  buttonTwoTextColor,
  buttonTwoFontFamily,
  buttonTwoBgColor,
  buttonTwoBorderWidth,
}: PublicHeroProps) {
  const posConfig: { desktop: string; mobile?: string } =
    typeof position === "string" ? { desktop: position } : position;
  const dPos = (posConfig.desktop as keyof typeof ALIGN_MAP) || "left";
  const mPos = (posConfig.mobile as keyof typeof ALIGN_MAP) || dPos;

  const { viewportRef, scale, isDesktop } =
    useDesignFrameScale(DESIGN_WIDTH);

  const headlineSpatial = hasElementSpatialData(layout, "hero-1-headline");
  const subheadingSpatial = hasElementSpatialData(layout, "hero-1-subheading");
  const buttonOneSpatial = hasElementSpatialData(layout, "hero-1-button-1");
  const buttonTwoSpatial = hasElementSpatialData(layout, "hero-1-button-2");
  const buttonsSpatial = buttonOneSpatial || buttonTwoSpatial;

  const containerAlign =
    headlineSpatial || subheadingSpatial || buttonsSpatial
      ? ""
      : `${ALIGN_MAP[mPos].mobile.container} ${ALIGN_MAP[dPos].desktop.container}`;
  const buttonAlign = buttonsSpatial
    ? ""
    : `${ALIGN_MAP[mPos].mobile.button} ${ALIGN_MAP[dPos].desktop.button}`;
  const textMargin = subheadingSpatial
    ? ""
    : `${ALIGN_MAP[mPos].mobile.margin} ${ALIGN_MAP[dPos].desktop.margin}`;

  const images = backgroundImages?.length
    ? backgroundImages
    : [backgroundImage];
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1 || backgroundAnimation === "none") return;
    const timer = setInterval(
      () => setCurrentIndex((prev) => (prev + 1) % images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [images.length, backgroundAnimation]);

  const resolvedHeadline = resolveContent(layout, "hero-1-headline", headline);
  const resolvedSubheading = resolveContent(
    layout,
    "hero-1-subheading",
    subheading,
  );
  const resolvedButtonOne = resolveContent(
    layout,
    "hero-1-button-1",
    buttonOne,
  );
  const resolvedButtonTwo = resolveContent(
    layout,
    "hero-1-button-2",
    buttonTwo,
  );

  const styles = {
    headline: resolveElementStyles(
      layout,
      "hero-1-headline",
      headingTextColor,
      { fontWeight: "bold" },
    ),
    subheading: resolveElementStyles(
      layout,
      "hero-1-subheading",
      subheadingTextColor,
      { fontWeight: "normal" },
    ),
    buttonOne: resolveElementStyles(
      layout,
      "hero-1-button-1",
      buttonOneTextColor,
      { fontWeight: "bold" },
    ),
    buttonTwo: resolveElementStyles(
      layout,
      "hero-1-button-2",
      buttonTwoTextColor,
      { fontWeight: "bold" },
    ),
  };

  const scaled = {
    headline: useScaledTextStyle(layout, "hero-1-headline", {
      color: headingTextColor,
      fontFamily: headingFontFamily || "var(--font-heading, inherit)",
      ...styles.headline,
    }),
    subheading: useScaledTextStyle(layout, "hero-1-subheading", {
      color: subheadingTextColor,
      fontFamily: subheadingFontFamily || "var(--font-body, inherit)",
      ...styles.subheading,
    }),
    buttonOne: useScaledTextStyle(layout, "hero-1-button-1", {
      color: buttonOneTextColor || "#ffffff",
      backgroundColor: buttonOneBgColor,
      borderWidth: buttonOneBorderWidth,
      borderStyle: buttonOneBorderWidth ? "solid" : "none",
      borderColor: "currentColor",
      fontFamily: buttonOneFontFamily || "var(--font-body, inherit)",
      ...styles.buttonOne,
    }),
    buttonTwo: useScaledTextStyle(layout, "hero-1-button-2", {
      color: buttonTwoTextColor || "#ffffff",
      backgroundColor: buttonTwoBgColor,
      borderWidth: buttonTwoBorderWidth,
      borderStyle: buttonTwoBorderWidth ? "solid" : "none",
      borderColor: "currentColor",
      fontFamily: buttonTwoFontFamily || "var(--font-body, inherit)",
      ...styles.buttonTwo,
    }),
  };

  return (
    <section
      className={`relative w-full ${height} overflow-hidden ${images.length > 0 ? "bg-black text-white" : "bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"} transition-all`}
    >
      <div className="absolute inset-0 z-0 pointer-events-none">
        {images.length > 0 && (
          <div className="absolute inset-0 bg-black">
            {images.map((img: string, idx: number) => {
              const isActive = idx === currentIndex;
              const isKenBurns = backgroundAnimation === "ken-burns";
              const scaleVal =
                isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
              const opacity = isActive ? 1 : 0;
              const transition = `opacity 1s ease-in-out, transform ${isKenBurns ? "6s ease-out" : "0s"}`;

              return (
                <img
                  key={idx}
                  src={img}
                  alt={`Hero ${idx}`}
                  className="absolute inset-0 object-cover w-full h-full transform-gpu"
                  style={{
                    opacity,
                    transform: scaleVal,
                    transition,
                    zIndex: isActive ? 1 : 0,
                  }}
                />
              );
            })}
          </div>
        )}
        {overlayStyle === "accent-glow"
          ? OVERLAY_PRESETS["accent-glow"](accentGradient)
          : OVERLAY_PRESETS[overlayStyle]}
      </div>

      <div
        ref={viewportRef}
        className="relative z-20 h-full w-full flex items-center justify-center overflow-hidden"
      >
        <div
          className="@container flex flex-col justify-center"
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
          <div
            data-layout-frame="hero"
            className={`relative w-full max-w-[var(--layout-frame-width)] px-4 mx-auto flex flex-col justify-center ${containerAlign} transition-all duration-300`}
          >
            <div className="max-w-3xl w-full pointer-events-none">
              <div className="mb-6">
                <h1
                  data-layout-node="hero-1-headline"
                  ref={scaled.headline.ref}
                  className="text-5xl @md:text-7xl @lg:text-8xl tracking-tight leading-tight pointer-events-auto"
                  style={scaled.headline.style}
                >
                  {resolvedHeadline}
                </h1>
              </div>

              <div className="mb-[4rem]">
                <p
                  data-layout-node="hero-1-subheading"
                  ref={scaled.subheading.ref}
                  className={`text-lg @md:text-xl leading-relaxed ${textMargin} pointer-events-auto`}
                  style={scaled.subheading.style}
                >
                  {resolvedSubheading}
                </p>
              </div>

              <div
                className={`flex flex-wrap gap-5 ${buttonAlign} transition-all duration-300 pointer-events-auto`}
              >
                <Link
                  href={buttonOneLink}
                  data-layout-node="hero-1-button-1"
                  ref={scaled.buttonOne.ref}
                  className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full text-white w-fit shrink-0 ${!buttonOneBgColor ? `bg-gradient-to-r ${accentGradient}` : ""} transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)]`}
                  style={scaled.buttonOne.style}
                >
                  <ShoppingBagIcon className="shrink-0 w-5 h-5" />
                  <span className="whitespace-nowrap">{resolvedButtonOne}</span>
                </Link>

                <Link
                  href={buttonTwoLink}
                  data-layout-node="hero-1-button-2"
                  ref={scaled.buttonTwo.ref}
                  className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full text-white w-fit shrink-0 ${!buttonTwoBgColor ? `bg-gradient-to-r ${accentGradient}` : ""} transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)]`}
                  style={scaled.buttonTwo.style}
                >
                  <span className="whitespace-nowrap">{resolvedButtonTwo}</span>
                  <ArrowRightIcon className="shrink-0 w-5 h-5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <MobileLayoutStyles
        layout={layout}
        ids={[
          "hero-1-headline",
          "hero-1-subheading",
          "hero-1-button-1",
          "hero-1-button-2",
        ]}
      />
    </section>
  );
}
