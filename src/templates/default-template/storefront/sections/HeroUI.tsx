"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { renderButtonIcon } from "../../shared/StorefrontIcon";
import {
  resolveElementStyles,
  resolveFontScale,
  normalizeBackgroundAnimation,
  paddingYClass,
  MobileLayoutStyles,
} from "../../shared/layoutUtils";
import { useStorefrontHref } from "@/src/context/StorefrontRoutingContext";
import {
  useMediaQuery,
  useResolvedContent,
  useScaledTextStyle,
} from "../../shared/useScaledTextStyle";
import {
  OVERLAY_PRESETS,
  renderOverlay,
  type OverlayType,
} from "../../shared/overlayPresets";
import { DESIGN_WIDTH, HERO_TYPE_SCALE } from "../../shared/designConstants";

export { OVERLAY_PRESETS, type OverlayType };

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

export interface PublicHeroProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layout?: any;
  storeSlug?: string;
  height?: string;
  paddingY?: string;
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
  overlayOpacity?: number;
  headingFontFamily?: string;
  subheadingFontFamily?: string;
  buttonOneTextColor?: string;
  buttonOneFontFamily?: string;
  buttonOneBgColor?: string;
  buttonOneBorderWidth?: string;
  buttonOneBorderColor?: string;
  buttonOneRadius?: string;
  buttonTwoTextColor?: string;
  buttonTwoFontFamily?: string;
  buttonTwoBgColor?: string;
  buttonTwoBorderWidth?: string;
  buttonTwoBorderColor?: string;
  buttonTwoRadius?: string;
}

function useDesignFrameScale() {
  const viewportRef = useRef<HTMLDivElement>(null);
  return { viewportRef };
}

export default function HeroUI({
  layout,
  storeSlug,
  height = "h-[85vh] min-h-[500px]",
  paddingY = "normal",
  headline = "Elevate Your Lifestyle",
  subheading = "Experience the perfect blend of style and quality with our curated essentials.",
  buttonOne = "Shop Collection",
  buttonTwo = "Learn More",
  buttonOneLink = "/categories",
  buttonTwoLink = "/about",
  backgroundImage = "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
  backgroundImages,
  backgroundAnimation = "crossfade",
  position = "left",
  headingTextColor = "#f8fafc",
  subheadingTextColor = "#cbd5e1",
  accentGradient = "from-[#f97316] to-[#ea580c]",
  overlayStyle = "frosted-glass",
  overlayOpacity,
  headingFontFamily,
  subheadingFontFamily,
  buttonOneTextColor,
  buttonOneFontFamily,
  buttonOneBgColor,
  buttonOneBorderWidth,
  buttonOneBorderColor,
  buttonOneRadius,
  buttonTwoTextColor,
  buttonTwoFontFamily,
  buttonTwoBgColor,
  buttonTwoBorderWidth,
  buttonTwoBorderColor,
  buttonTwoRadius,
}: PublicHeroProps) {
  const posConfig: { desktop: string; mobile?: string } =
    typeof position === "string" ? { desktop: position } : position;
  const dPos = (posConfig.desktop as keyof typeof ALIGN_MAP) || "left";
  const mPos = (posConfig.mobile as keyof typeof ALIGN_MAP) || dPos;

  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const bp = isMobile ? "mobile" : "desktop";
  const buttonOneFontScale = resolveFontScale(layout, "hero-1-button-1", bp) ?? 1;
  const buttonTwoFontScale = resolveFontScale(layout, "hero-1-button-2", bp) ?? 1;
  const b1Icon = renderButtonIcon(
    layout,
    "hero-1-button-1",
    "shopping-bag",
    "left",
    20,
    bp,
  );
  const b2Icon = renderButtonIcon(
    layout,
    "hero-1-button-2",
    "arrow-right",
    "right",
    20,
    bp,
  );

  const { viewportRef } = useDesignFrameScale();
  const resolveStoreHref = useStorefrontHref(storeSlug);

  const containerAlign = `${ALIGN_MAP[mPos].mobile.container} ${ALIGN_MAP[dPos].desktop.container}`;
  const buttonAlign = `${ALIGN_MAP[mPos].mobile.button} ${ALIGN_MAP[dPos].desktop.button}`;
  const textMargin = `${ALIGN_MAP[mPos].mobile.margin} ${ALIGN_MAP[dPos].desktop.margin}`;

  const images = backgroundImages?.length
    ? backgroundImages
    : [backgroundImage];
  const resolvedAnimation = normalizeBackgroundAnimation(
    backgroundAnimation,
    "crossfade",
  );
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1 || resolvedAnimation === "none") return;
    const timer = setInterval(
      () => setCurrentIndex((prev) => (prev + 1) % images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [images.length, resolvedAnimation]);

  const resolvedHeadline = useResolvedContent(
    layout,
    "hero-1-headline",
    headline,
  );
  const resolvedSubheading = useResolvedContent(
    layout,
    "hero-1-subheading",
    subheading,
  );
  const resolvedButtonOne = useResolvedContent(
    layout,
    "hero-1-button-1",
    buttonOne,
  );
  const resolvedButtonTwo = useResolvedContent(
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

  const { ref: headlineRef, style: headlineStyle } = useScaledTextStyle(
    layout,
    "hero-1-headline",
    {
      color: headingTextColor,
      fontFamily: headingFontFamily || "var(--font-heading, inherit)",
      ...styles.headline,
    },
  );
  const { ref: subheadingRef, style: subheadingStyle } = useScaledTextStyle(
    layout,
    "hero-1-subheading",
    {
      color: subheadingTextColor,
      fontFamily: subheadingFontFamily || "var(--font-body, inherit)",
      ...styles.subheading,
    },
  );
  const { ref: buttonOneRef, style: buttonOneStyle } = useScaledTextStyle(
    layout,
    "hero-1-button-1",
    {
      color: buttonOneTextColor || "#ffffff",
      ...(buttonOneBgColor
        ? { backgroundColor: buttonOneBgColor, backgroundImage: "none" }
        : {}),
      borderWidth: buttonOneBorderWidth,
      borderStyle:
        buttonOneBorderWidth && buttonOneBorderWidth !== "0px"
          ? "solid"
          : "none",
      borderColor: buttonOneBorderColor || "currentColor",
      borderRadius: buttonOneRadius,
      fontFamily: buttonOneFontFamily || "var(--font-body, inherit)",
      ...styles.buttonOne,
    },
  );
  const { ref: buttonTwoRef, style: buttonTwoStyle } = useScaledTextStyle(
    layout,
    "hero-1-button-2",
    {
      color: buttonTwoTextColor || "#ffffff",
      ...(buttonTwoBgColor
        ? { backgroundColor: buttonTwoBgColor, backgroundImage: "none" }
        : {}),
      borderWidth: buttonTwoBorderWidth,
      borderStyle:
        buttonTwoBorderWidth && buttonTwoBorderWidth !== "0px"
          ? "solid"
          : "none",
      borderColor: buttonTwoBorderColor || "currentColor",
      borderRadius: buttonTwoRadius,
      fontFamily: buttonTwoFontFamily || "var(--font-body, inherit)",
      ...styles.buttonTwo,
    },
  );

  return (
    <section
      className={`relative w-full ${height} overflow-hidden ${images.length > 0 ? "bg-black text-white" : "bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"} transition-colors duration-200`}
    >
      <div className="absolute inset-0 z-0 pointer-events-none">
        {images.length > 0 && (
          <div className="absolute inset-0 bg-black">
            {images.map((img: string, idx: number) => {
              const isActive = idx === currentIndex;
              const isKenBurns = resolvedAnimation === "ken-burns";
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
        {renderOverlay(overlayStyle, {
          accentGradient,
          opacity: overlayOpacity,
        })}
      </div>

      <div
        ref={viewportRef}
        className="relative z-20 h-full w-full flex items-center justify-center overflow-hidden"
      >
        <div
          className="@container flex flex-col justify-center"
          style={{
            width: "100%",
            maxWidth: DESIGN_WIDTH,
            flexShrink: 0,
          }}
        >
          <div
            data-layout-frame="hero"
            className={`relative w-full max-w-[var(--layout-frame-width)] px-4 mx-auto flex flex-col justify-center ${paddingYClass(paddingY)} ${containerAlign} transition-[padding] duration-300`}
          >
            <div className="max-w-3xl w-full pointer-events-none">
              <div
                className="relative mb-6 w-full"
                style={
                  layout?.isHidden?.["hero-1-headline"]
                    ? { display: "none" }
                    : undefined
                }
              >
                <h1
                  aria-hidden="true"
                  className={`${HERO_TYPE_SCALE.headline} invisible pointer-events-none select-none`}
                  style={{
                    fontFamily:
                      headingFontFamily || "var(--font-heading, inherit)",
                    fontWeight: styles.headline.fontWeight,
                    fontStyle: styles.headline.fontStyle,
                    textTransform: styles.headline.textTransform,
                    lineHeight: styles.headline.lineHeight,
                    letterSpacing: styles.headline.letterSpacing,
                    fontSize: layout?.fontSize?.["hero-1-headline"]?.[bp]
                      ? `${layout.fontSize["hero-1-headline"][bp]}px`
                      : layout?.fontSize?.["hero-1-headline"]?.desktop
                        ? `${layout.fontSize["hero-1-headline"].desktop}px`
                        : undefined,
                  }}
                >
                  {resolvedHeadline || "\u00A0"}
                </h1>
                <h1
                  data-layout-node="hero-1-headline"
                  ref={headlineRef}
                  className={`${HERO_TYPE_SCALE.headline} pointer-events-auto`}
                  style={{
                    ...headlineStyle,
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: headlineStyle.width ?? "100%",
                    minHeight: headlineStyle.height,
                  }}
                >
                  {resolvedHeadline}
                </h1>
              </div>

              <div
                className="relative mb-[4rem] w-full"
                style={
                  layout?.isHidden?.["hero-1-subheading"]
                    ? { display: "none" }
                    : undefined
                }
              >
                <p
                  aria-hidden="true"
                  className={`${HERO_TYPE_SCALE.subheading} ${textMargin} invisible pointer-events-none select-none`}
                  style={{
                    fontFamily:
                      subheadingFontFamily || "var(--font-body, inherit)",
                    fontWeight: styles.subheading.fontWeight,
                    fontStyle: styles.subheading.fontStyle,
                    textTransform: styles.subheading.textTransform,
                    lineHeight: styles.subheading.lineHeight,
                    letterSpacing: styles.subheading.letterSpacing,
                    fontSize: layout?.fontSize?.["hero-1-subheading"]?.[bp]
                      ? `${layout.fontSize["hero-1-subheading"][bp]}px`
                      : layout?.fontSize?.["hero-1-subheading"]?.desktop
                        ? `${layout.fontSize["hero-1-subheading"].desktop}px`
                        : undefined,
                  }}
                >
                  {resolvedSubheading || "\u00A0"}
                </p>
                <p
                  data-layout-node="hero-1-subheading"
                  ref={subheadingRef}
                  className={`${HERO_TYPE_SCALE.subheading} ${textMargin} pointer-events-auto`}
                  style={{
                    ...subheadingStyle,
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: subheadingStyle.width ?? "100%",
                    minHeight: subheadingStyle.height,
                  }}
                >
                  {resolvedSubheading}
                </p>
              </div>

              <div
                className={`flex flex-col @md:flex-row @md:flex-wrap gap-4 @md:gap-5 ${buttonAlign} pointer-events-auto`}
              >
                <div
                  className="relative inline-block w-fit shrink-0"
                  style={
                    layout?.isHidden?.["hero-1-button-1"]
                      ? { display: "none" }
                      : undefined
                  }
                >
                  <span
                    aria-hidden="true"
                    className="invisible pointer-events-none select-none flex items-center justify-center gap-2 px-10 py-4 rounded-full w-fit shrink-0"
                    style={{
                      fontFamily:
                        buttonOneFontFamily || "var(--font-body, inherit)",
                      fontWeight: styles.buttonOne.fontWeight,
                      fontStyle: styles.buttonOne.fontStyle,
                      textTransform: styles.buttonOne.textTransform,
                      letterSpacing: styles.buttonOne.letterSpacing,
                      fontSize: layout?.fontSize?.["hero-1-button-1"]?.[bp]
                        ? `${layout.fontSize["hero-1-button-1"][bp]}px`
                        : layout?.fontSize?.["hero-1-button-1"]?.desktop
                          ? `${layout.fontSize["hero-1-button-1"].desktop}px`
                          : undefined,
                      ...(buttonOneBorderWidth
                        ? {
                            borderWidth: buttonOneBorderWidth,
                            borderStyle:
                              buttonOneBorderWidth !== "0px" ? "solid" : "none",
                          }
                        : {}),
                      ...(buttonOneRadius
                        ? { borderRadius: buttonOneRadius }
                        : {}),
                    }}
                  >
                    {b1Icon.position === "left" && b1Icon.node}
                    <span className="whitespace-nowrap">
                      {resolvedButtonOne || "\u00A0"}
                    </span>
                    {b1Icon.position === "right" && b1Icon.node}
                  </span>
                  <Link
                    href={resolveStoreHref(
                      layout?.buttonLinks?.["hero-1-button-1"] || buttonOneLink,
                      "/categories",
                    )}
                    data-layout-node="hero-1-button-1"
                    ref={buttonOneRef}
                    className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full text-white shrink-0 ${!buttonOneBgColor ? `bg-gradient-to-r ${accentGradient}` : ""} transition-[transform,box-shadow,background-color,color] duration-200 shadow-[0_0_20px_rgba(255,255,255,0.1)]`}
                    style={{
                      ...buttonOneStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width:
                        buttonOneStyle.width ??
                        (buttonOneFontScale !== 1 ? "max-content" : "100%"),
                      minHeight: buttonOneStyle.height,
                    }}
                  >
                    {b1Icon.position === "left" && b1Icon.node}
                    <span className="whitespace-nowrap">
                      {resolvedButtonOne}
                    </span>
                    {b1Icon.position === "right" && b1Icon.node}
                  </Link>
                </div>

                <div
                  className="relative inline-block w-fit shrink-0"
                  style={
                    layout?.isHidden?.["hero-1-button-2"]
                      ? { display: "none" }
                      : undefined
                  }
                >
                  <span
                    aria-hidden="true"
                    className="invisible pointer-events-none select-none flex items-center justify-center gap-2 px-10 py-4 rounded-full w-fit shrink-0"
                    style={{
                      fontFamily:
                        buttonTwoFontFamily || "var(--font-body, inherit)",
                      fontWeight: styles.buttonTwo.fontWeight,
                      fontStyle: styles.buttonTwo.fontStyle,
                      textTransform: styles.buttonTwo.textTransform,
                      letterSpacing: styles.buttonTwo.letterSpacing,
                      fontSize: layout?.fontSize?.["hero-1-button-2"]?.[bp]
                        ? `${layout.fontSize["hero-1-button-2"][bp]}px`
                        : layout?.fontSize?.["hero-1-button-2"]?.desktop
                          ? `${layout.fontSize["hero-1-button-2"].desktop}px`
                          : undefined,
                      ...(buttonTwoBorderWidth
                        ? {
                            borderWidth: buttonTwoBorderWidth,
                            borderStyle:
                              buttonTwoBorderWidth !== "0px" ? "solid" : "none",
                          }
                        : {}),
                      ...(buttonTwoRadius
                        ? { borderRadius: buttonTwoRadius }
                        : {}),
                    }}
                  >
                    {b2Icon.position === "left" && b2Icon.node}
                    <span className="whitespace-nowrap">
                      {resolvedButtonTwo || "\u00A0"}
                    </span>
                    {b2Icon.position === "right" && b2Icon.node}
                  </span>
                  <Link
                    href={resolveStoreHref(
                      layout?.buttonLinks?.["hero-1-button-2"] || buttonTwoLink,
                      "/about",
                    )}
                    data-layout-node="hero-1-button-2"
                    ref={buttonTwoRef}
                    className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full text-white shrink-0 ${!buttonTwoBgColor ? `bg-gradient-to-r ${accentGradient}` : ""} transition-[transform,box-shadow,background-color,color] duration-200 shadow-[0_0_20px_rgba(255,255,255,0.1)]`}
                    style={{
                      ...buttonTwoStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width:
                        buttonTwoStyle.width ??
                        (buttonTwoFontScale !== 1 ? "max-content" : "100%"),
                      minHeight: buttonTwoStyle.height,
                    }}
                  >
                    {b2Icon.position === "left" && b2Icon.node}
                    <span className="whitespace-nowrap">
                      {resolvedButtonTwo}
                    </span>
                    {b2Icon.position === "right" && b2Icon.node}
                  </Link>
                </div>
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
