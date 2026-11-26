"use client";

import React from "react";
import Link from "next/link";
import { ArrowRightIcon, MapPinIcon, ShoppingBagIcon, StoreIcon } from "@/src/components/icons";
import type { ExploreStore } from "@/src/actions/explore.actions";
import { getStoreUrl } from "@/src/lib/site";

// ============================================================================
// TYPES
// ============================================================================

export type Stores = ExploreStore;

interface StoreDirectoryPageProps {
  totalStores: number;
  vendors: Stores[];
}

// ============================================================================
// HELPERS
// ============================================================================

const getLogoUrl = (logo: string | null) => {
  if (!logo) return null;
  return logo;
};

const getPrimaryNiche = (niche: string) => {
  if (!niche) return null;
  return niche.split(";")[0].trim();
};

// ============================================================================
// COMPONENT
// ============================================================================

const StoreDirectoryPage = ({ totalStores, vendors }: StoreDirectoryPageProps) => {
  return (
    <section className="min-h-screen pt-4 lg:pt-8 bg-[var(--color-bg-primary)]">
      <div className="relative z-10 max-w-7xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-[clamp(1.5rem,4vw,2.5rem)] font-extrabold text-[var(--color-text-primary)] tracking-tight">
            All Stores
          </h1>
          <p className="mt-4 text-base md:text-lg text-[var(--color-text-secondary)] max-w-2xl mx-auto">
            Browse every store on Sellexplore.
          </p>
          {totalStores > 0 && (
            <div className="mt-6 inline-flex items-center gap-2 bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-full px-4 py-1.5 text-sm text-[var(--color-text-secondary)]">
              <StoreIcon className="text-[var(--color-brand-primary)] w-4 h-4" />
              <span className="font-semibold text-[var(--color-text-primary)]">
                {totalStores}
              </span>
              {totalStores === 1 ? "store" : "stores"} available
            </div>
          )}
        </div>

        {/* Stores Grid */}
        {vendors.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
            {vendors.map((vendor) => {
              const nicheName = getPrimaryNiche(vendor.niche);

              return (
                <Link
                  key={vendor.id}
                  href={getStoreUrl(vendor.slug)}
                  className="group relative flex flex-col w-full bg-[var(--color-bg-surface)] rounded-t-3xl rounded-b-lg overflow-hidden shadow-sm hover:shadow-2xl transition-[transform,box-shadow] duration-300 hover:-translate-y-2 border border-[var(--color-border-default)]"
                >
                  {/* 1. AWNING / CANOPY SECTION */}
                  <div className="relative h-20 bg-[var(--color-brand-primary)] overflow-visible">
                    <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent,transparent_20px,rgba(255,255,255,0.15)_20px,rgba(255,255,255,0.15)_40px)]" />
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
                  <div className="relative px-4 pt-4 pb-4 bg-[var(--color-bg-surface)] flex-grow flex flex-col items-center">
                    <div className="w-20 h-20 rounded-full bg-[var(--color-bg-secondary)] border-4 border-[var(--color-bg-surface)] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300 overflow-hidden relative z-20 -mt-14 shadow-sm">
                      {vendor.logo ? (
                        <img
                          src={getLogoUrl(vendor.logo) || ""}
                          alt={vendor.store_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <StoreIcon
                          className="text-[var(--color-text-muted)] w-8 h-8"
                        />
                      )}
                    </div>

                    <div className="text-center mb-2 w-full">
                      <h3 className="text-base font-bold text-[var(--color-text-primary)] truncate px-2">
                        {vendor.store_name}
                      </h3>
                    </div>

                    {nicheName && (
                      <div className="mb-3">
                        <span className="inline-block px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--color-text-secondary)] bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] rounded-md">
                          {nicheName}
                        </span>
                      </div>
                    )}

                    {vendor.location && (
                      <div className="flex items-center gap-1.5 text-[var(--color-text-secondary)] text-xs mb-4">
                        <MapPinIcon className="flex-shrink-0 w-3 h-3" />
                        <span className="truncate max-w-[120px]">
                          {vendor.location}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 3. STORE BASE / FOUNDATION */}
                  <div className="bg-[var(--color-bg-secondary)] px-4 py-3 border-t border-[var(--color-border-default)] mt-auto">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 bg-[var(--color-bg-surface)] px-2.5 py-1 rounded-full border border-[var(--color-border-default)] shadow-sm">
                        <ShoppingBagIcon
                          className="text-[var(--color-brand-primary)] w-3 h-3"
                        />
                        <span className="text-xs font-bold text-[var(--color-text-primary)]">
                          {vendor.products_count}
                        </span>
                      </div>

                      <div className="w-8 h-8 rounded-full bg-[var(--color-brand-primary)] flex items-center justify-center text-[var(--color-on-brand)] shadow-md -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-[opacity,transform] duration-300">
                        <ArrowRightIcon className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  <div className="h-1.5 w-full bg-gradient-to-r from-[var(--color-border-default)] via-[var(--color-text-muted)] to-[var(--color-border-default)] opacity-20" />
                </Link>
              );
            })}
          </div>
        ) : (
          /* Empty State */
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="bg-[var(--color-bg-secondary)] p-6 rounded-full mb-4">
              <StoreIcon className="text-[var(--color-text-muted)] w-12 h-12" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
              No stores found
            </h3>
            <p className="text-[var(--color-text-secondary)] mt-2">
              Check back soon — stores are being added all the time.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

export default StoreDirectoryPage;