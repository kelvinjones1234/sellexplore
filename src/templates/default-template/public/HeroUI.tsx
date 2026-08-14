"use client";

import React, { useState, useEffect } from "react";
import { ArrowRightIcon, ShoppingBagIcon } from "@/src/components/icons";
import Link from "next/link";

// --- PRESETS & CONFIGURATION ---
export const OVERLAY_PRESETS = {
  "frosted-glass": (
    <>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[8px] z-10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 z-10" />
    </>
  ),
  "classic-noir": (
    <>
      <div className="absolute inset-0 bg-black/40 z-10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
    </>
  ),
  "warm-cinematic": (
    <>
      <div className="absolute inset-0 bg-amber-950/30 mix-blend-multiply z-10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent z-10" />
    </>
  ),
  "accent-glow": (accentGradient: string) => (
    <>
      <div className="absolute inset-0 bg-black/40 z-10" />
      <div
        className={`absolute inset-0 bg-gradient-to-t ${accentGradient} opacity-20 mix-blend-overlay z-10`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 z-10" />
    </>
  ),
  subtle: (
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10" />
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
      container: "md:items-start md:text-left",
      button: "md:justify-start",
      margin: "md:mr-auto",
    },
  },
  left: {
    mobile: {
      container: "items-start text-left",
      button: "justify-start",
      margin: "mr-auto",
    },
    desktop: {
      container: "md:items-start md:text-left",
      button: "md:justify-start",
      margin: "md:mr-auto",
    },
  },
  center: {
    mobile: {
      container: "items-center text-center",
      button: "justify-center",
      margin: "mx-auto",
    },
    desktop: {
      container: "md:items-center md:text-center",
      button: "md:justify-center",
      margin: "md:mx-auto",
    },
  },
  right: {
    mobile: {
      container: "items-end text-right",
      button: "justify-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "md:items-end md:text-right",
      button: "md:justify-end",
      margin: "md:ml-auto",
    },
  },
  end: {
    mobile: {
      container: "items-end text-right",
      button: "justify-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "md:items-end md:text-right",
      button: "md:justify-end",
      margin: "md:ml-auto",
    },
  },
};

export interface PublicHeroProps {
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
  headingFormats?: string[];
  subheadingFormats?: string[];

  buttonOneTextColor?: string;
  buttonOneFontFamily?: string;
  buttonOneFormats?: string[];
  buttonOneBgColor?: string;
  buttonOneBorderWidth?: string; // NEW: Border support

  buttonTwoTextColor?: string;
  buttonTwoFontFamily?: string;
  buttonTwoFormats?: string[];
  buttonTwoBgColor?: string;
  buttonTwoBorderWidth?: string; // NEW: Border support
}

export default function HeroUI({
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
  headingFormats,
  subheadingFormats,

  buttonOneTextColor,
  buttonOneFontFamily,
  buttonOneFormats,
  buttonOneBgColor,
  buttonOneBorderWidth,

  buttonTwoTextColor,
  buttonTwoFontFamily,
  buttonTwoFormats,
  buttonTwoBgColor,
  buttonTwoBorderWidth,
}: PublicHeroProps) {
  const posConfig: { desktop: string; mobile?: string } =
    typeof position === "string" ? { desktop: position } : position;
  const dPos = (posConfig.desktop as keyof typeof ALIGN_MAP) || "left";
  const mPos = (posConfig.mobile as keyof typeof ALIGN_MAP) || dPos;
  const containerAlign = `${ALIGN_MAP[mPos].mobile.container} ${ALIGN_MAP[dPos].desktop.container}`;
  const buttonAlign = `${ALIGN_MAP[mPos].mobile.button} ${ALIGN_MAP[dPos].desktop.button}`;
  const textMargin = `${ALIGN_MAP[mPos].mobile.margin} ${ALIGN_MAP[dPos].desktop.margin}`;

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

  const getFormatStyles = (
    formats?: string[],
    defaultWeight: "normal" | "bold" = "normal",
  ) => {
    if (!formats)
      return {
        fontWeight: defaultWeight,
        fontStyle: "normal",
        textDecoration: "none",
      };
    return {
      fontWeight: formats.includes("bold") ? "bold" : "normal",
      fontStyle: formats.includes("italic") ? "italic" : "normal",
      textDecoration: formats.includes("underline") ? "underline" : "none",
    };
  };

  return (
    <section
      className={`relative w-full ${height} overflow-hidden bg-black text-white`}
    >
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-black">
          {images.map((img: string, idx: number) => {
            const isActive = idx === currentIndex;
            const isKenBurns = backgroundAnimation === "ken-burns";
            const scale = isActive && isKenBurns ? "scale(1.1)" : "scale(1)";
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
                  transform: scale,
                  transition,
                  zIndex: isActive ? 1 : 0,
                }}
              />
            );
          })}
        </div>
        {overlayStyle === "accent-glow"
          ? OVERLAY_PRESETS["accent-glow"](accentGradient)
          : OVERLAY_PRESETS[overlayStyle]}
      </div>

      <div
        className={`relative z-20 h-full max-w-[1000px] px-4 mx-auto flex flex-col justify-center ${containerAlign}`}
      >
        <div className="max-w-3xl w-full">
          <h1
            className="text-5xl md:text-7xl lg:text-8xl mb-6 tracking-tight leading-tight"
            style={{
              color: headingTextColor,
              fontFamily: headingFontFamily || "var(--font-heading, inherit)",
              ...getFormatStyles(headingFormats, "bold"),
            }}
          >
            {headline}
          </h1>

          <p
            className={`text-lg md:text-xl mb-10 leading-relaxed ${textMargin}`}
            style={{
              color: subheadingTextColor,
              fontFamily: subheadingFontFamily || "var(--font-body, inherit)",
              ...getFormatStyles(subheadingFormats, "normal"),
            }}
          >
            {subheading}
          </p>

          <div className={`flex flex-wrap gap-5 ${buttonAlign}`}>
            <Link
              href={buttonOneLink}
              className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full hover:opacity-90 hover:scale-105 active:scale-95 transition-all duration-300 shadow-[0_0_20px_rgba(255,255,255,0.1)] ${!buttonOneBgColor ? `bg-gradient-to-r ${accentGradient}` : ""}`}
              style={{
                color: buttonOneTextColor || "#ffffff",
                backgroundColor: buttonOneBgColor,
                borderWidth: buttonOneBorderWidth,
                borderStyle: buttonOneBorderWidth ? "solid" : "none",
                borderColor: "currentColor", // Matches the text color automatically
                fontFamily: buttonOneFontFamily || "var(--font-body, inherit)",
                ...getFormatStyles(buttonOneFormats, "bold"),
              }}
            >
              <ShoppingBagIcon className="shrink-0 w-5 h-5" />
              <span>{buttonOne}</span>
            </Link>

            <Link
              href={buttonTwoLink}
              className={`flex items-center justify-center gap-2 px-10 py-4 rounded-full hover:opacity-90 hover:scale-105 active:scale-95 transition-all duration-300 shadow-[0_0_20px_rgba(255,255,255,0.1)] ${!buttonTwoBgColor ? `bg-gradient-to-r ${accentGradient}` : ""}`}
              style={{
                color: buttonTwoTextColor || "#ffffff",
                backgroundColor: buttonTwoBgColor,
                borderWidth: buttonTwoBorderWidth,
                borderStyle: buttonTwoBorderWidth ? "solid" : "none",
                borderColor: "currentColor",
                fontFamily: buttonTwoFontFamily || "var(--font-body, inherit)",
                ...getFormatStyles(buttonTwoFormats, "bold"),
              }}
            >
              <span>{buttonTwo}</span>
              <ArrowRightIcon className="shrink-0 w-5 h-5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
