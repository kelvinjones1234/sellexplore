"use client";

import React, { useCallback, useState } from "react";
import { motion, AnimatePresence, PanInfo, Variants } from "framer-motion";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon, PauseIcon } from "@/src/components/icons";
import type { ExploreBannerItem } from "@/src/actions/explore.actions";

// --- HELPER FUNCTION ---
function normalizeImageUrl(src?: string | null): string | null {
  if (!src) return null;

  const trimmed = src.trim();
  if (trimmed === "") return null;

  return trimmed;
}

// --- TYPES ---
export type BannerItem = ExploreBannerItem;

interface ExploreAdsBannerProps {
  items?: BannerItem[];
}

// --- ANIMATION VARIANTS ---
const smoothTransition = {
  type: "tween",
  ease: [0.25, 1, 0.5, 1],
  duration: 0.8,
} as const;

const slideVariants: Variants = {
  enter: (dir: number) => ({
    x: dir > 0 ? "100%" : "-100%",
    opacity: 0,
    scale: 1.05,
    filter: "brightness(0.6)",
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    filter: "brightness(1)",
    zIndex: 1,
    transition: { x: smoothTransition, opacity: { duration: 0.6 } },
  },
  exit: (dir: number) => ({
    x: dir < 0 ? "100%" : "-100%",
    opacity: 0,
    scale: 1,
    filter: "brightness(0.6)",
    zIndex: 0,
    transition: { x: smoothTransition, opacity: { duration: 0.6 } },
  }),
};

const textContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.3 },
  },
};

const textItemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", damping: 25, stiffness: 100 },
  },
};

const ExploreAdsBanner = ({ items = [] }: ExploreAdsBannerProps) => {
  const banners = items.filter((item) => normalizeImageUrl(item.file_url));
  const [page, setPage] = useState([0, 0]);
  const [currentIndex, direction] = page;
  const [isPaused, setIsPaused] = useState(false);

  const imageIndex =
    banners.length > 0
      ? ((currentIndex % banners.length) + banners.length) % banners.length
      : 0;

  const currentItem = banners[imageIndex];

  const paginate = useCallback(
    (dir: number) => setPage([currentIndex + dir, dir]),
    [currentIndex],
  );

  React.useEffect(() => {
    if (isPaused || banners.length === 0) return;
    const timer = setInterval(() => paginate(1), 6000);
    return () => clearInterval(timer);
  }, [isPaused, paginate, banners.length]);

  const swipeConfidenceThreshold = 5000;
  const swipePower = (offset: number, velocity: number) =>
    Math.abs(offset) * velocity;

  const handleDragEnd = (_e: unknown, { offset, velocity }: PanInfo) => {
    const swipe = swipePower(offset.x, velocity.x);
    if (swipe < -swipeConfidenceThreshold) paginate(1);
    else if (swipe > swipeConfidenceThreshold) paginate(-1);
  };

  if (!banners || banners.length === 0) return null;

  const currentImageUrl = normalizeImageUrl(currentItem.file_url);

  return (
    <section
      className="relative w-full h-[65vh] min-h-[400px] md:h-[550px] overflow-hidden rounded-b-[2rem] md:rounded-b-3xl shadow-xl group mx-auto bg-gray-900"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <AnimatePresence initial={false} custom={direction} mode="popLayout">
        <motion.div
          key={currentIndex}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.3}
          onDragEnd={handleDragEnd}
          className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing touch-pan-y"
        >
          {currentImageUrl ? (
            <motion.img
              src={currentImageUrl}
              alt={currentItem.caption}
              className="w-full h-full object-cover rounded-b-[2rem] md:rounded-b-3xl pointer-events-none select-none"
              initial={{ scale: 1.1 }}
              animate={{ scale: 1 }}
              transition={{ duration: 8, ease: "linear" }}
              draggable={false}
            />
          ) : (
            <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-500">
              No Image Available
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent md:via-black/20 rounded-b-[2rem] md:rounded-b-3xl" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-transparent to-transparent opacity-60 md:opacity-100 rounded-b-[2rem] md:rounded-b-3xl" />

          <div className="absolute inset-0 flex flex-col justify-end p-6 pb-32 sm:pb-24 lg:p-36 pointer-events-none mx-auto max-w-[1200px]">
            <motion.div
              key={`text-${currentIndex}`}
              variants={textContainerVariants}
              initial="hidden"
              animate="visible"
              className="w-full pointer-events-auto"
            >
              <motion.h2
                variants={textItemVariants}
                style={{ color: currentItem.caption_color || "#FFFFFF" }}
                className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold drop-shadow-xl leading-tight mb-2 sm:mb-4"
              >
                {currentItem.caption}
              </motion.h2>

              {currentItem.subcaption && (
                <motion.p
                  variants={textItemVariants}
                  style={{ color: currentItem.subcaption_color || "#E5E7EB" }}
                  className="text-sm sm:text-base md:text-lg mb-6 sm:mb-8 max-w-xl line-clamp-2 md:line-clamp-none font-medium drop-shadow-md"
                >
                  {currentItem.subcaption}
                </motion.p>
              )}
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="absolute inset-y-0 left-4 right-4 hidden md:flex items-center justify-between pointer-events-none z-30">
        <motion.button
          onClick={() => paginate(-1)}
          className="pointer-events-auto w-12 h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-black transition-all duration-300"
          whileHover={{ scale: 1.1, x: -2 }}
          whileTap={{ scale: 0.9 }}
          aria-label="Previous slide"
        >
          <ChevronLeftIcon className="w-6 h-6" />
        </motion.button>
        <motion.button
          onClick={() => paginate(1)}
          className="pointer-events-auto w-12 h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-black transition-all duration-300"
          whileHover={{ scale: 1.1, x: 2 }}
          whileTap={{ scale: 0.9 }}
          aria-label="Next slide"
        >
          <ChevronRightIcon className="w-6 h-6" />
        </motion.button>
      </div>

      {currentItem.link && (
        <motion.div variants={textItemVariants}>
          <Link
            href={currentItem.link}
            className="inline-block z-20 absolute bottom-4 right-4"
          >
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              style={{
                backgroundColor: currentItem.button_color || "#FFFFFF",
                color: currentItem.text_color || "#000000",
              }}
              className="w-full sm:w-auto group inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 font-bold text-[.7rem] sm:text-xs rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300"
            >
              Explore Now{" "}
              <ExternalLinkIcon className="sm:w-[18px] sm:h-[18px] w-4 h-4" />
            </motion.button>
          </Link>
        </motion.div>
      )}

      <div className="absolute bottom-4 sm:bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-3 z-10 p-2">
        {banners.map((_, idx) => (
          <button
            key={idx}
            onClick={() => paginate(idx - imageIndex)}
            className={`h-2 rounded-full transition-all duration-300 ${
              idx === imageIndex
                ? "w-8 sm:w-12 bg-white"
                : "w-2 sm:w-3 bg-white/40 hover:bg-white/60"
            }`}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>

      {isPaused && (
        <div className="absolute top-4 right-4 z-30 px-3 py-1 rounded-full text-[10px] sm:text-xs text-white bg-black/40 backdrop-blur-sm flex items-center gap-1 border border-white/10">
          <PauseIcon className="sm:w-3 sm:h-3 w-2.5 h-2.5" />
          <span className="hidden sm:inline">Paused</span>
        </div>
      )}
    </section>
  );
};

export default ExploreAdsBanner;