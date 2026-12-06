"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/src/components/icons";
import type { ExploreBannerItem } from "@/src/actions/explore.actions";

interface ExploreMidBannersCarouselProps {
  banners: ExploreBannerItem[];
  heading?: string;
}

const SLIDE_GAP_PX = 12;

export default function ExploreMidBannersCarousel({
  banners,
  heading,
}: ExploreMidBannersCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activePage, setActivePage] = useState(0);

  if (banners.length === 0) return null;

  const pageCount = Math.max(1, Math.ceil(banners.length / 2));
  const showControls = banners.length > 1;
  const isSingle = banners.length === 1;

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || pageCount <= 1) return;

    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    if (el.scrollLeft >= maxScroll - 6) {
      if (activePage !== pageCount - 1) setActivePage(pageCount - 1);
      return;
    }

    const stride = Math.max(1, el.clientWidth + SLIDE_GAP_PX);
    const nextPage = Math.max(
      0,
      Math.min(pageCount - 1, Math.round(el.scrollLeft / stride)),
    );
    if (nextPage !== activePage) {
      setActivePage(nextPage);
    }
  };

  const goToPage = (pageIdx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(pageCount - 1, pageIdx));
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targetLeft =
      clamped === pageCount - 1
        ? maxScroll
        : Math.min(maxScroll, clamped * (el.clientWidth + SLIDE_GAP_PX));

    el.scrollTo({ left: targetLeft, behavior: "smooth" });
    setActivePage(clamped);
  };

  return (
    <section
      aria-label={heading || "Featured campaigns"}
      className="mt-14 sm:mt-16"
    >
      {/* Header row with controls */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
          {heading || "Featured campaigns"}
        </h2>

        {showControls && (
          <div className="flex items-center gap-2.5 shrink-0">
            {pageCount > 1 && (
              <div
                className="hidden sm:flex items-center gap-1.5 mr-1"
                aria-label="Carousel pages"
              >
                {Array.from({ length: pageCount }).map((_, idx) => {
                  const isActive = idx === activePage;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => goToPage(idx)}
                      aria-label={`View campaigns slide ${idx + 1}`}
                      aria-current={isActive ? "true" : undefined}
                      className={`h-1.5 rounded-full transition-[width,background-color] duration-200 cursor-pointer ${
                        isActive
                          ? "w-5 bg-black"
                          : "w-1.5 bg-black/20 hover:bg-black/40"
                      }`}
                    />
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activePage <= 0}
                onClick={() => goToPage(activePage - 1)}
                aria-label="Previous campaign slides"
                className="w-9 h-9 rounded-full bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] inline-flex items-center justify-center text-black hover:bg-[#f2f4f5] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-[background-color,opacity,transform] duration-150 cursor-pointer"
              >
                <ChevronLeftIcon className="w-4 h-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                disabled={activePage >= pageCount - 1}
                onClick={() => goToPage(activePage + 1)}
                aria-label="Next campaign slides"
                className="w-9 h-9 rounded-full bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] inline-flex items-center justify-center text-black hover:bg-[#f2f4f5] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-[background-color,opacity,transform] duration-150 cursor-pointer"
              >
                <ChevronRightIcon className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Horizontal 2-slide track */}
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-1 -mx-3 px-3 scroll-px-3 sm:mx-0 sm:px-0 sm:scroll-px-0"
      >
        {banners.map((banner) => (
          <Link
            key={banner.id}
            href={banner.link || "/explore"}
            className={`group relative flex flex-col justify-end rounded-[24px] overflow-hidden min-h-[220px] sm:min-h-[250px] bg-[#141414] ring-1 ring-inset ring-black/10 shadow-[var(--shop-shadow-card)] shrink-0 snap-start ${
              isSingle
                ? "w-full"
                : "w-[88%] sm:w-[76%] md:w-[calc(50%-6px)]"
            }`}
          >
            {banner.file_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={banner.file_url}
                alt={banner.caption}
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-85 transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] motion-reduce:transition-none"
              />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />

            <div className="relative z-10 p-6 sm:p-7 flex flex-col justify-end h-full">
              <div className="max-w-md">
                <h3 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.03em] leading-[1.2] text-white line-clamp-2">
                  {banner.caption}
                </h3>
                {banner.subcaption && (
                  <p className="mt-1.5 text-[13.5px] sm:text-[14px] leading-[1.4] text-white/85 line-clamp-2">
                    {banner.subcaption}
                  </p>
                )}
              </div>

              <div className="mt-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-black px-4 py-2 text-[12.5px] font-semibold group-hover:bg-white/95 transition-[background-color,transform] duration-150">
                  <span>{banner.cta_label || "Shop now"}</span>
                  <ArrowRightIcon
                    className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={2.2}
                  />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
