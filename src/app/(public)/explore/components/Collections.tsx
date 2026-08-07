"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Store, Layers, ArrowUpRight } from "lucide-react";
import Link from "next/link";

// --- Helper to handle image URLs ---
function normalizeImageUrl(src?: string | null): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (trimmed === "") return null;
  return trimmed;
}

// --- Types ---
interface AllStoresResponse {
  total_stores: number;
  stores: {
    store_name: string;
    slug: string;
    logo: string | null;
  }[];
}

interface Niche {
  niche: string;
  total: number;
  slug: string;
}

interface CollectionsProps {
  allStoresData?: AllStoresResponse | null;
  niches: Niche[];
}

const Collections = ({ allStoresData, niches }: CollectionsProps) => {
  const [currentLogoIndex, setCurrentLogoIndex] = useState(0);

  const stores = allStoresData?.stores || [];
  const totalStores = allStoresData?.total_stores || 0;

  // Slideshow logic for the featured box (Total Stores)
  useEffect(() => {
    if (stores.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentLogoIndex((prev) => (prev + 1) % stores.length);
    }, 3000); // Change logo every 3 seconds

    return () => clearInterval(interval);
  }, [stores.length]);

  return (
    <section className="mt-12">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl md:text-3xl font-bold text-[var(--color-brand-primary)]">
          Collections
        </h2>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 auto-rows-[11rem] sm:auto-rows-[14rem]">
        {/* ==============================================
            BIG BOX: Total Stores + Logo Slideshow 
            (Always First, takes 2x2 space)
           ============================================== */}
        <div className="col-span-2 row-span-2 group relative rounded-3xl overflow-hidden shadow-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] hover:shadow-2xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2">
          {/* Animated Background Logos */}
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--color-bg-secondary)]/50">
            <AnimatePresence mode="wait">
              {stores.length > 0 && stores[currentLogoIndex] ? (
                <motion.div
                  key={currentLogoIndex}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 0.15, scale: 1.2 }} // Low opacity for background effect
                  exit={{ opacity: 0, scale: 1.5 }}
                  transition={{ duration: 1 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  {(() => {
                    const imgUrl = normalizeImageUrl(
                      stores[currentLogoIndex].logo,
                    );
                    return imgUrl ? (
                      <div className="relative w-full h-full">
                        <img
                          src={imgUrl}
                          alt={stores[currentLogoIndex].store_name}
                          className="absolute inset-0 w-full h-full object-contain p-12 blur-sm grayscale"
                        />
                      </div>
                    ) : (
                      <Store
                        size={120}
                        className="text-[var(--color-text-muted)]"
                      />
                    );
                  })()}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Foreground Content */}
          <Link href={`/explore/stores`}>
            <div className="absolute inset-0 flex flex-col justify-between p-6 sm:p-8 z-10">
              <div>
                <span className="inline-block px-3 py-1 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-xs font-bold rounded-full mb-4 shadow-sm">
                  Explore All
                </span>
                <h3 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--color-text-primary)] tracking-tight">
                  {totalStores}
                </h3>
                <p className="text-lg sm:text-xl text-[var(--color-text-secondary)] font-medium">
                  Active Stores
                </p>
              </div>

              {/* Current Active Logo (Small & Clear in corner) */}
              <div className="flex items-end justify-between">
                <div className="flex -space-x-3 overflow-hidden p-1">
                  <p className="text-xs text-[var(--color-text-muted)] max-w-[150px] line-clamp-2">
                    Discover unique brands and products from our top vendors.
                  </p>
                </div>

                <div className="w-12 h-12 rounded-full bg-[var(--color-bg-primary)] shadow-md flex items-center justify-center border border-[var(--color-border-default)]">
                  <ArrowUpRight
                    className="text-[var(--color-brand-primary)]"
                    size={20}
                  />
                </div>
              </div>
            </div>
          </Link>
        </div>

        {/* ==============================================
            NICHE BOXES
           ============================================== */}
        {niches.map((nicheItem, index) => {
          // Parse "Name; Description"
          const parts = nicheItem.niche.split(";");
          const title = parts[0] || "Category";
          const description = parts[1] || "Explore products in this category.";

          return (
            <Link
              key={index}
              href={`explore/${nicheItem.slug}/`}
              className="group relative col-span-1 row-span-1 rounded-3xl overflow-hidden bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 flex flex-col"
            >
              {/* Decorative Gradient Background */}
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-brand-primary)]/5 via-transparent to-[var(--color-brand-primary)]/5 opacity-50 group-hover:opacity-100 transition-opacity" />

              <div className="relative p-5 h-full flex flex-col justify-between z-10">
                {/* Header */}
                <div className="flex justify-between items-start">
                  <div className="p-2 bg-[var(--color-bg-primary)]/80 backdrop-blur-sm rounded-2xl w-fit shadow-sm">
                    <Layers
                      size={20}
                      className="text-[var(--color-brand-primary)]"
                    />
                  </div>
                  <span className="text-xs font-bold bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] px-2 py-1 rounded-lg border border-[var(--color-border-default)]">
                    {nicheItem.total}
                  </span>
                </div>

                {/* Text */}
                <div className="mt-2">
                  <h3 className="text-base sm:text-lg font-bold text-[var(--color-text-primary)] line-clamp-1 mb-1 group-hover:text-[var(--color-brand-primary)] transition-colors">
                    {title}
                  </h3>
                  <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2 leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default Collections;
