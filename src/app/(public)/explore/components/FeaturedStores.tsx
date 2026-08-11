"use client";

import React from "react";
import Link from "next/link";
import { ArrowRightIcon, MapPinIcon, ShoppingBagIcon, StoreIcon } from "@/src/components/icons";
import { getStoreUrl } from "@/src/lib/site";

// --- Types ---
interface FeaturedVendor {
  store_name: string;
  slug: string;
  location: string;
  products_count: number;
  logo: string | null;
  niche?: string;
}

interface FeaturedStoresProps {
  vendors: FeaturedVendor[];
}

// Helper for Niche
const getPrimaryNiche = (niche?: string) => {
  if (!niche) return null;
  // Split by semicolon and take the first part
  return niche.split(";")[0].trim();
};

const FeaturedStores = ({ vendors }: FeaturedStoresProps) => {
  if (!vendors || vendors.length === 0) return null;

  return (
    <section className="mt-24 relative">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-sm md:text-lg font-semibold text-[var(--color-brand-primary)] flex items-center gap-3">
          Featured Stores
        </h2>
      </div>

      {/* Scroll Container */}
      <div className="flex overflow-x-auto gap-5 pb-8 pt-2 px-2 -mx-2 scrollbar-hide snap-x snap-mandatory">
        {vendors.map((vendor, index) => {
          // Calculate niche per vendor
          const nicheName = getPrimaryNiche(vendor.niche);

          return (
            <Link
              key={index}
              href={getStoreUrl(vendor.slug)}
              className="group relative flex-shrink-0 w-[180px] snap-start bg-[var(--color-bg-surface)] rounded-t-3xl rounded-b-lg overflow-hidden shadow-sm hover:shadow-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2"
            >
              {/* 1. AWNING / CANOPY SECTION */}
              <div className="relative h-16 bg-[var(--color-brand-primary)] overflow-visible">
                {/* Striped Pattern Overlay */}
                <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent,transparent_20px,rgba(255,255,255,0.15)_20px,rgba(255,255,255,0.15)_40px)]" />

                {/* Awning Scalloped Edge (SVG) */}
                <div className="absolute -bottom-3 left-0 right-0 h-4 text-[var(--color-brand-primary)] z-10">
                  <svg
                    className="w-full h-full"
                    preserveAspectRatio="none"
                    viewBox="0 0 240 16"
                    fill="currentColor"
                  >
                    <path d="M0,0 Q12,16 24,0 T48,0 T72,0 T96,0 T120,0 T144,0 T168,0 T192,0 T216,0 T240,0 L240,16 L0,16 Z" />
                  </svg>
                </div>
              </div>

              {/* 2. STOREFRONT WINDOW (CONTENT) */}
              <div className="relative px-4 pt-8 pb-4 bg-[var(--color-bg-surface)]">
                {/* Logo Display */}
                <div className="mx-auto w-20 h-20 rounded-full bg-[var(--color-bg-secondary)] border-4 border-[var(--color-bg-surface)] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform duration-300 overflow-hidden relative z-20 -mt-12">
                  {vendor.logo ? (
                    <img
                      src={vendor.logo}
                      alt={vendor.store_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <StoreIcon className="text-[var(--color-text-muted)] w-8 h-8" />
                  )}
                </div>

                {/* Store Name */}
                <div className="text-center mb-2">
                  <div className="inline-block bg-[var(--color-bg-secondary)] px-3 py-1.5 rounded-lg">
                    <h3 className="text-base font-bold text-[var(--color-text-primary)] truncate max-w-[150px]">
                      {vendor.store_name}
                    </h3>
                  </div>
                </div>

                {/* Niche Display (Conditional) */}
                {nicheName && (
                  <div className="text-center">
                    <span className="inline-block px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--color-text-secondary)] bg-[var(--color-bg-secondary)]/50 border border-[var(--color-border-default)] rounded-md truncate max-w-[150px]">
                      {nicheName}
                    </span>
                  </div>
                )}

                {/* Location */}
                {vendor.location && (
                  <div className="flex items-center justify-center gap-1.5 text-[var(--color-text-secondary)] mb-2">
                    <MapPinIcon className="flex-shrink-0 w-3 h-3" />
                    <span className="text-xs truncate max-w-[150px]">
                      {vendor.location}
                    </span>
                  </div>
                )}
              </div>

              {/* 3. STORE BASE / FOUNDATION */}
              <div className="bg-[var(--color-bg-secondary)] px-4 py-3 border-t border-[var(--color-border-default)]">
                <div className="flex items-center justify-between">
                  {/* Product Count Badge */}
                  <div className="flex items-center gap-1.5 bg-[var(--color-bg-surface)] px-2.5 py-1 rounded-full border border-[var(--color-border-default)] shadow-sm">
                    <ShoppingBagIcon
                      className="text-[var(--color-brand-primary)] w-3 h-3"
                    />
                    <span className="text-xs font-bold text-[var(--color-text-primary)]">
                      {vendor.products_count}
                    </span>
                  </div>

                  {/* Visit Arrow Button */}
                  <div className="w-7 h-7 rounded-full bg-[var(--color-brand-primary)] flex items-center justify-center text-[var(--color-on-brand)] shadow-md -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-300">
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {/* Decorative Door Line at Bottom */}
              <div className="h-1.5 w-full bg-gradient-to-r from-[var(--color-border-default)] via-[var(--color-text-muted)] to-[var(--color-border-default)] opacity-20" />
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default FeaturedStores;
