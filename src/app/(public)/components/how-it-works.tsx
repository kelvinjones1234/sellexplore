"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeftIcon, ChevronRightIcon, StarIcon } from "@/src/components/icons";

interface ShowcaseTile {
  name: string;
  price: string;
  image: string;
}

interface CategorySlide {
  id: number;
  title: string;
  image: string;
  description: string;
  rating: string;
  storeCount: string;
  href: string;
  tiles: ShowcaseTile[];
}

const slides: CategorySlide[] = [
  {
    id: 1,
    title: "Food & Drinks",
    image:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1200&h=800&fit=crop&auto=format",
    description:
      "Menus, fresh produce, and pantry staples with instant checkout.",
    rating: "4.9",
    storeCount: "1.4k",
    href: "/explore/food-groceries",
    tiles: [
      {
        name: "Single Origin Coffee",
        price: "₦11,900",
        image:
          "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600&h=600&fit=crop&auto=format",
      },
      {
        name: "Wildflower Honey Jar",
        price: "₦8,500",
        image:
          "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=400&fit=crop&auto=format",
      },
      {
        name: "Artisan Sourdough Loaf",
        price: "₦4,800",
        image:
          "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=400&fit=crop&auto=format",
      },
      {
        name: "Farm Fresh Produce Box",
        price: "₦18,000",
        image:
          "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=400&h=400&fit=crop&auto=format",
      },
    ],
  },
  {
    id: 2,
    title: "Fashion & Apparel",
    image:
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&h=800&fit=crop&auto=format",
    description:
      "Clothing, footwear, and accessories with clean size and variant options.",
    rating: "4.8",
    storeCount: "2.3k",
    href: "/explore/fashion-apparel",
    tiles: [
      {
        name: "Tailored Linen Blazer",
        price: "₦42,000",
        image:
          "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&h=600&fit=crop&auto=format",
      },
      {
        name: "Court Leather Sneakers",
        price: "₦46,400",
        image:
          "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&h=600&fit=crop&auto=format",
      },
      {
        name: "Structured Tote Bag",
        price: "₦29,500",
        image:
          "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=500&h=500&fit=crop&auto=format",
      },
      {
        name: "Essential Cotton Tee",
        price: "₦14,000",
        image:
          "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=500&h=500&fit=crop&auto=format",
      },
    ],
  },
  {
    id: 3,
    title: "Electronics",
    image:
      "https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=1200&h=800&fit=crop&auto=format",
    description:
      "Phones, audio, and gadgets ready to browse and order without back-and-forth.",
    rating: "4.9",
    storeCount: "1.8k",
    href: "/explore/electronics-gadgets",
    tiles: [
      {
        name: "Studio Wireless Audio",
        price: "₦76,000",
        image:
          "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop&auto=format",
      },
      {
        name: "Minimalist Smart Watch",
        price: "₦64,000",
        image:
          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&h=400&fit=crop&auto=format",
      },
      {
        name: "Mechanical Keycap Set",
        price: "₦38,500",
        image:
          "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400&h=400&fit=crop&auto=format",
      },
      {
        name: "AMOLED Fitness Tracker",
        price: "₦52,000",
        image:
          "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=400&h=400&fit=crop&auto=format",
      },
    ],
  },
  {
    id: 4,
    title: "Home & Decor",
    image:
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1200&h=800&fit=crop&auto=format",
    description:
      "Furniture and home essentials presented in a clean visual catalog.",
    rating: "4.8",
    storeCount: "940",
    href: "/explore",
    tiles: [
      {
        name: "Accent Lounge Chair",
        price: "₦125,000",
        image:
          "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=500&h=500&fit=crop",
      },
      {
        name: "Modern Kitchen Suite",
        price: "₦48,000",
        image:
          "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80",
      },
      {
        name: "Canvas Travel Carryall",
        price: "₦34,000",
        image:
          "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80",
      },
      {
        name: "Boutique Table Styling",
        price: "₦22,500",
        image:
          "https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=800&q=80",
      },
    ],
  },
  {
    id: 5,
    title: "Beauty & Wellness",
    image:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=1200&h=800&fit=crop&auto=format",
    description:
      "Skincare, cosmetics, and fragrances built for effortless repeat orders.",
    rating: "4.9",
    storeCount: "1.9k",
    href: "/explore/beauty-personal-care",
    tiles: [
      {
        name: "Botanical Glow Serum",
        price: "₦14,500",
        image:
          "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=600&h=600&fit=crop&auto=format",
      },
      {
        name: "Hydrating Dew Drops",
        price: "₦16,800",
        image:
          "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=400&h=400&fit=crop&auto=format",
      },
      {
        name: "Silk Body Moisturizer",
        price: "₦12,000",
        image:
          "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=400&h=400&fit=crop&auto=format",
      },
      {
        name: "Calm Barrier Essence",
        price: "₦19,200",
        image:
          "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=400&fit=crop&auto=format",
      },
    ],
  },
];

function getCircularOffset(index: number, activeIndex: number, total: number) {
  let offset = index - activeIndex;
  const half = Math.floor(total / 2);
  if (offset > half) offset -= total;
  if (offset < -half) offset += total;
  return offset;
}

export default function HowItWorks() {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const dragStartXRef = useRef<number | null>(null);
  const dragDeltaRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const touchHorizontalRef = useRef<boolean | null>(null);
  const suppressClickRef = useRef(false);

  const total = slides.length;
  const activeSlide = slides[activeIndex];

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goTo = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || isPaused || isDragging) return;
    const timer = window.setTimeout(goNext, 4500);
    return () => window.clearTimeout(timer);
  }, [activeIndex, prefersReducedMotion, isPaused, isDragging, goNext]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest("button, a")) return;
    dragStartXRef.current = e.clientX;
    dragDeltaRef.current = 0;
    suppressClickRef.current = false;
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging || dragStartXRef.current === null) return;

    const handleWindowPointerMove = (e: PointerEvent) => {
      if (dragStartXRef.current === null) return;
      const delta = e.clientX - dragStartXRef.current;
      dragDeltaRef.current = delta;
      if (Math.abs(delta) > 6) {
        suppressClickRef.current = true;
      }
      setDragX(delta);
    };

    const finishDrag = () => {
      const delta = dragDeltaRef.current;
      if (delta <= -45) {
        goNext();
      } else if (delta >= 45) {
        goPrev();
      }
      dragStartXRef.current = null;
      dragDeltaRef.current = 0;
      setDragX(0);
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [isDragging, goNext, goPrev]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    touchHorizontalRef.current = null;
    dragDeltaRef.current = 0;
    suppressClickRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = e.touches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (touchHorizontalRef.current === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      touchHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
    }

    if (touchHorizontalRef.current) {
      if (!isDragging) setIsDragging(true);
      dragDeltaRef.current = dx;
      if (Math.abs(dx) > 6) {
        suppressClickRef.current = true;
      }
      setDragX(dx);
    }
  };

  const finishTouch = () => {
    if (touchHorizontalRef.current) {
      const delta = dragDeltaRef.current;
      if (delta <= -35) {
        goNext();
      } else if (delta >= 35) {
        goPrev();
      }
    }
    touchStartRef.current = null;
    touchHorizontalRef.current = null;
    dragDeltaRef.current = 0;
    setDragX(0);
    setIsDragging(false);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    }
  };

  return (
    <section
      aria-label="What you can sell on SellExplore"
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="!mt-0 relative overflow-x-clip lg:-ml-24 lg:pl-24 py-14 sm:py-20 md:py-[96px]"
      style={{ backgroundColor: "var(--color-warm-sand)" }}
    >
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="mb-8 sm:mb-10 md:mb-12 text-center md:text-left">
          <h2 className="type-display max-w-[920px] mx-auto md:mx-0 uppercase text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-[var(--color-hero-dark-orange)] text-balance">
            Built for what{" "}
            <span className="block text-[var(--color-brand-primary)]">
              you sell
            </span>
          </h2>
        </div>

      {/* MOBILE CAROUSEL (< 768px): Peeking center-stage cards with clean flex flow */}
      <div className="md:hidden">
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={finishTouch}
          onTouchCancel={finishTouch}
          onClickCapture={handleClickCapture}
          className="relative h-[456px] overflow-x-clip -mx-3 sm:-mx-6 select-none touch-pan-y"
        >
          {slides.map((slide, index) => {
            const offset = getCircularOffset(index, activeIndex, total);
            const isActive = offset === 0;
            const isAdjacent = Math.abs(offset) === 1;
            const isVisible = isActive || isAdjacent;

            return (
              <div
                key={slide.id}
                style={{
                  zIndex: isActive ? 20 : isAdjacent ? 10 : 0,
                  transform: `translateX(${offset * 314 + dragX}px)`,
                  opacity: isVisible ? 1 : 0,
                  transition: isDragging
                    ? "none"
                    : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease-out",
                }}
                className={`absolute top-0 left-1/2 -ml-[150px] w-[300px] h-[456px] ${
                  isVisible ? "" : "pointer-events-none"
                }`}
              >
                <div
                  onClick={() => {
                    if (!isActive && isAdjacent) goTo(index);
                  }}
                  style={{
                    transform: `scale(${isActive ? 1 : 0.95})`,
                    filter: isActive ? "blur(0px)" : "blur(1px)",
                    transformOrigin:
                      offset < 0 ? "100% 50%" : offset > 0 ? "0% 50%" : "50% 50%",
                    transition:
                      "transform 420ms cubic-bezier(0.22, 1, 0.36, 1), filter 420ms ease-out",
                  }}
                  className="relative size-full rounded-[var(--radius-card)] overflow-hidden bg-black"
                >
                  <Image
                    src={slide.image}
                    alt={slide.title}
                    fill
                    sizes="300px"
                    draggable={false}
                    className="object-cover object-center"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.48) 46%, rgba(0,0,0,0.22) 72%, rgba(0,0,0,0.58) 100%)",
                    }}
                  />

                  {/* Flex Column Layout prevents text/grid overlap */}
                  <div className="relative z-10 flex flex-col justify-between h-full p-4 gap-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1 text-white">
                        <div className="truncate text-[16px] font-semibold tracking-[-0.02em] leading-[1.2]">
                          {slide.title}
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-[12px] font-medium tracking-[-0.014em] text-white/85 tabular-nums">
                          <span>{slide.rating}</span>
                          <StarIcon aria-hidden="true" className="w-3 h-3 shrink-0" />
                          <span className="text-white/65">({slide.storeCount})</span>
                        </div>
                        <p className="mt-1.5 text-[12px] tracking-[-0.014em] leading-[1.35] text-white/85 line-clamp-2">
                          {slide.description}
                        </p>
                      </div>

                      <Link
                        href={slide.href}
                        draggable={false}
                        className="shrink-0 h-9 px-3.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md ring-1 ring-inset ring-white/30 text-[13px] font-semibold tracking-[-0.014em] text-white inline-flex items-center justify-center active:scale-[0.96] transition-[transform,background-color]"
                      >
                        Explore
                      </Link>
                    </div>

                    <div className="grid grid-cols-2 gap-2 h-[232px] shrink-0">
                      {slide.tiles.map((tile) => (
                        <Link
                          key={tile.name}
                          href={slide.href}
                          draggable={false}
                          aria-label={`${tile.name} (${tile.price})`}
                          className="group relative rounded-[14px] overflow-hidden bg-white ring-1 ring-inset ring-black/10 active:scale-[0.96] transition-transform"
                        >
                          <Image
                            src={tile.image}
                            alt={tile.name}
                            fill
                            sizes="130px"
                            draggable={false}
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/55 backdrop-blur-sm px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums leading-tight">
                            {tile.price}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile Pill Pagination Dots + Prev/Next Controls */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous category"
            className="w-8 h-8 rounded-full pill-control inline-flex items-center justify-center text-ink active:scale-[0.96] transition-transform cursor-pointer"
          >
            <ChevronLeftIcon className="w-4 h-4" strokeWidth={2} />
          </button>

          <div
            role="group"
            aria-label="Choose a featured category"
            className="flex items-center gap-1.5"
          >
            {slides.map((slide, index) => {
              const isCurrent = index === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`Go to ${slide.title}`}
                  aria-current={isCurrent ? "true" : undefined}
                  className="p-1 focus-visible:outline focus-visible:outline-offset-1 focus-visible:outline-[var(--color-brand-primary)] rounded-full cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                      isCurrent
                        ? "w-5 bg-[var(--color-brand-primary)]"
                        : "w-1.5 bg-black/20"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next category"
            className="w-8 h-8 rounded-full pill-control inline-flex items-center justify-center text-ink active:scale-[0.96] transition-transform cursor-pointer"
          >
            <ChevronRightIcon className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* DESKTOP CAROUSEL (>= 768px): Flex layout prevents any overlap */}
      <div
        onPointerDown={handlePointerDown}
        onClickCapture={handleClickCapture}
        className="hidden md:block relative w-full min-h-[440px] lg:min-h-[480px] rounded-[var(--radius-card)] overflow-hidden bg-black select-none cursor-grab active:cursor-grabbing"
      >
        {/* Crossfading Hero Images */}
        {slides.map((slide, index) => {
          const isCurrent = index === activeIndex;
          return (
            <div
              key={slide.id}
              aria-hidden={!isCurrent}
              className={`pointer-events-none absolute inset-0 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCurrent ? "opacity-100 scale-100 z-0" : "opacity-0 scale-[1.04] z-0"
              }`}
            >
              <Image
                src={slide.image}
                alt={slide.title}
                fill
                priority={index === 0}
                sizes="(max-width: 1200px) 100vw, 1200px"
                draggable={false}
                className="object-cover object-center"
              />
            </div>
          );
        })}

        {/* Shop-style Dual Radial Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              "radial-gradient(90% 140% at 0% 100%, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.6) 38%, rgba(0,0,0,0.24) 68%, transparent 100%), radial-gradient(45% 55% at 0% 0%, rgba(0,0,0,0.54) 0%, transparent 100%)",
          }}
        />

        {/* Two-column flex container */}
        <div className="relative z-20 min-h-[440px] lg:min-h-[480px] p-6 lg:p-8 flex items-stretch justify-between gap-6 lg:gap-10">
          {/* Left Column: Meta -> Copy -> Controls */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-6">
            <div className="pointer-events-none text-white">
              <div className="text-[15px] font-semibold tracking-[-0.02em] leading-[1.25]">
                {activeSlide.title}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[13px] font-medium tracking-[-0.017em] text-white/80 tabular-nums">
                <span>{activeSlide.rating}</span>
                <StarIcon aria-hidden="true" className="w-3 h-3 shrink-0" />
                <span className="text-white/60">({activeSlide.storeCount} stores)</span>
              </div>
            </div>

            <div className="pointer-events-none">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeSlide.id}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: 10 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -6 }
                  }
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col gap-3"
                >
                  <h3 className="text-[clamp(1.75rem,1.4rem+1.6vw,2.75rem)]/[1.06] font-semibold tracking-[-0.045em] text-white text-balance">
                    {activeSlide.title}
                  </h3>
                  <p className="type-body-lg text-white/85 max-w-[460px]">
                    {activeSlide.description}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex flex-wrap items-center gap-3 sm:gap-4"
            >
              <Link
                href={activeSlide.href}
                draggable={false}
                className="h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md ring-1 ring-inset ring-white/30 type-body font-semibold text-white inline-flex items-center justify-center active:scale-[0.96] transition-[transform,background-color]"
              >
                Explore category
              </Link>

              <div
                role="group"
                aria-label="Choose a featured category"
                className="flex items-center gap-1"
              >
                {slides.map((slide, index) => {
                  const isCurrent = index === activeIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => goTo(index)}
                      aria-label={`Go to ${slide.title}`}
                      aria-current={isCurrent ? "true" : undefined}
                      className="p-1.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                          isCurrent ? "w-5 bg-white" : "w-1.5 bg-white/40 hover:bg-white/65"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous category"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md ring-1 ring-inset ring-white/25 text-white inline-flex items-center justify-center active:scale-[0.96] transition-[transform,background-color] cursor-pointer"
                >
                  <ChevronLeftIcon className="w-4 h-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next category"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md ring-1 ring-inset ring-white/25 text-white inline-flex items-center justify-center active:scale-[0.96] transition-[transform,background-color] cursor-pointer"
                >
                  <ChevronRightIcon className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: 2x2 Floating Product Cards */}
          <div className="w-[250px] lg:w-[336px] shrink-0 self-center aspect-square">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeSlide.id}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: 6 }
                }
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.97, y: -4 }
                }
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-2 gap-2.5 size-full"
              >
                {activeSlide.tiles.map((tile) => (
                  <Link
                    key={tile.name}
                    href={activeSlide.href}
                    draggable={false}
                    aria-label={`${tile.name} (${tile.price})`}
                    className="group relative rounded-[20px] overflow-hidden bg-white ring-1 ring-inset ring-black/10 active:scale-[0.97] transition-transform"
                  >
                    <Image
                      src={tile.image}
                      alt={tile.name}
                      fill
                      sizes="(max-width: 1024px) 125px, 168px"
                      draggable={false}
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-0.5 text-[12px] font-semibold text-white tabular-nums">
                      {tile.price}
                    </div>
                  </Link>
                ))}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
