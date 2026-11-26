"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import GetStartedButton from "./GetStartedButton";

const SOCIAL_PLATFORMS = ["WhatsApp", "Instagram", "Facebook", "X"];

const CONSTELLATION_TILES = [
  {
    src: "/image1.jpg",
    offset: "md:-translate-y-1.5",
    mobileOffset: "-translate-y-1.5 -rotate-[1.5deg]",
  },
  {
    src: "/image3.jpg",
    offset: "md:translate-y-1.5",
    mobileOffset: "translate-y-1.5 rotate-[1.5deg]",
  },
  {
    src: "/image4.jpg",
    offset: "md:-translate-y-1.5",
    mobileOffset: "-translate-y-1.5 -rotate-[1.5deg]",
  },
  {
    src: "/image6.jpg",
    offset: "md:translate-y-1.5",
    mobileOffset: "translate-y-1.5 rotate-[1.5deg]",
  },
];

const HeroSection = () => {
  const [wordIndex, setWordIndex] = useState(0);
  const [charCount, setCharCount] = useState(SOCIAL_PLATFORMS[0].length);
  const [phase, setPhase] = useState<"typing" | "pausing" | "deleting">(
    "pausing",
  );

  useEffect(() => {
    const word = SOCIAL_PLATFORMS[wordIndex];
    const delay =
      phase === "pausing"
        ? 1600
        : phase === "deleting"
          ? 50
          : charCount === 0
            ? 220
            : 95;

    const timer = window.setTimeout(() => {
      if (phase === "pausing") {
        setPhase("deleting");
      } else if (phase === "deleting") {
        if (charCount > 1) {
          setCharCount((c) => c - 1);
        } else {
          setCharCount(0);
          setWordIndex((idx) => (idx + 1) % SOCIAL_PLATFORMS.length);
          setPhase("typing");
        }
      } else {
        const nextCount = charCount + 1;
        setCharCount(nextCount);
        if (nextCount >= word.length) {
          setPhase("pausing");
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [wordIndex, charCount, phase]);

  const displayText = SOCIAL_PLATFORMS[wordIndex].slice(0, charCount);

  return (
    <section className="pt-6 sm:pt-12 lg:pt-14 pb-4 sm:pb-8 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
      {/* Floating Showcase Constellation */}
      <div className="hidden md:grid grid-cols-4 gap-4 items-end mb-10 sm:mb-12 max-w-[840px] mx-auto">
        {CONSTELLATION_TILES.map((tile) => (
          <div
            key={tile.src}
            className={`card-elevated p-2 transition-transform duration-200 hover:-translate-y-1 ${tile.offset}`}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden card-media-inner bg-[var(--color-canvas-mist)]">
              <Image
                src={tile.src}
                alt="SellExplore storefront showcase"
                fill
                priority
                sizes="200px"
                className="object-cover"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Mobile Horizontal Constellation Strip */}
      <div className="md:hidden overflow-x-auto py-6 mb-4 no-scrollbar snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 -mx-4 sm:-mx-6">
        <div className="flex items-center gap-3 w-max mx-auto px-4 sm:px-6">
          {CONSTELLATION_TILES.map((tile) => (
            <div
              key={tile.src}
              className={`w-[116px] shrink-0 snap-start card-elevated p-1.5 transition-transform active:scale-[0.96] ${tile.mobileOffset}`}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden card-media-inner bg-[var(--color-canvas-mist)]">
                <Image
                  src={tile.src}
                  alt="SellExplore storefront showcase"
                  fill
                  priority
                  sizes="116px"
                  className="object-cover"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Centered Editorial Copy */}
      <div className="text-center max-w-[740px] mx-auto">
        <h1 className="type-display !font-bold text-ink">
          Get found on Google.
          <br />
          Sell faster on{" "}
          <span className="inline-flex items-baseline text-[var(--color-brand-primary)]">
            <span>{displayText || "\u00A0"}</span>
            <span
              className="ml-0.5 inline-block w-[2px] h-[0.88em] bg-[var(--color-brand-primary)] animate-pulse align-middle"
              aria-hidden="true"
            />
          </span>
        </h1>

        <p className="mt-4 sm:mt-6 type-body-lg text-[var(--color-muted-gray)] max-w-[580px] mx-auto">
          Launch a storefront in minutes, share one link anywhere, and take
          orders without messy DMs.
        </p>

        <div className="mt-6 sm:mt-8 flex justify-center">
          <GetStartedButton />
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
