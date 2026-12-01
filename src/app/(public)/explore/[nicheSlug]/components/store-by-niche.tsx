"use client";

import { useState, useMemo, useCallback } from "react";
import { ArrowRightIcon, MapPinIcon, SearchIcon, ShoppingBagIcon, StoreIcon } from "@/src/components/icons";
import Link from "next/link";
import { getStoreUrl } from "@/src/lib/site";

// --- Types (Matched to the explore server actions) ---
interface StoreInterface {
  id: string;
  store_name: string;
  slug: string;
  logo: string | null;
  location: string;
  niche: string;
  products_count: number;
}

interface StoreByNicheProps {
  slug?: string;
  stores: StoreInterface[];
}

// --- Helpers ---

const getLogoUrl = (logo: string | null | undefined) => {
  if (!logo) return null;
  return logo.trim() || null;
};

// Updated to take 'niche' string directly
const getPrimaryNiche = (nicheString: string) => {
  if (!nicheString) return "General";
  return nicheString.split(";")[0].trim();
};

const StoreByNiche = ({ stores }: StoreByNicheProps) => {
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Client-side filtering
  const filteredStores = useMemo(() => {
    if (!stores) return [];
    if (searchQuery.trim() === "") return stores;

    const lowerQuery = searchQuery.toLowerCase();
    return stores.filter(
      (store) =>
        store.store_name?.toLowerCase().includes(lowerQuery) ||
        store.location?.toLowerCase().includes(lowerQuery)
    );
  }, [stores, searchQuery]);

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  return (
    <div className="min-h-screen pt-4 lg:pt-8 bg-[var(--color-bg-primary)]">
      <div className="relative z-10 max-w-7xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
        {/* --- Header --- */}
        <div className="text-center mb-12">
          <h1 className="text-[clamp(1.5rem,4vw,2.5rem)] font-extrabold text-[var(--color-text-primary)] tracking-tight">
            Discover Vendors
          </h1>
          <p className="mt-4 text-base md:text-lg text-[var(--color-text-secondary)] max-w-2xl mx-auto">
            Browse unique shops, curated collections, and top-rated sellers in
            this category.
          </p>
        </div>

        {/* --- Search Box --- */}
        <div className="px-4 py-3 mb-12">
          <div className="relative max-w-xl mx-auto group">
            <SearchIcon
              className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[var(--color-text-muted)] group-focus-within:text-[var(--color-brand-primary)] transition-colors w-5 h-5"
            />
            <input
              type="text"
              placeholder="Search stores by name or location..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-full border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:ring-2 focus:ring-[var(--color-brand-primary)] focus:border-transparent outline-none shadow-sm transition-[border-color,box-shadow] duration-150"
            />
          </div>
        </div>

        {/* --- Stores Grid --- */}
        <div className="py-4">
          {filteredStores.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
              {filteredStores.map((store, index) => {
                // FIX: Use 'store.niche', not 'store.niche_slug'
                const nicheName = getPrimaryNiche(store.niche);
                const logoUrl = getLogoUrl(store.logo);

                return (
                  <Link
                    key={store.id || store.store_name || index}
                    href={getStoreUrl(store.slug)}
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
                      {/* Logo Display */}
                      <div className="w-20 h-20 rounded-full bg-[var(--color-bg-secondary)] border-4 border-[var(--color-bg-surface)] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300 overflow-hidden relative z-20 -mt-14 shadow-sm">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={store.store_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <StoreIcon
                            className="text-[var(--color-text-muted)] w-8 h-8"
                          />
                        )}
                      </div>

                      {/* Store Name */}
                      <div className="text-center mb-2 w-full">
                        <h3 className="text-base font-bold text-[var(--color-text-primary)] truncate px-2">
                          {store.store_name}
                        </h3>
                      </div>

                      {/* Niche Badge */}
                      <div className="mb-3">
                        <span className="inline-block px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--color-text-secondary)] bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] rounded-md">
                          {nicheName}
                        </span>
                      </div>

                      {/* Location */}
                      {store.location && (
                        <div className="flex items-center gap-1.5 text-[var(--color-text-secondary)] text-xs mb-4">
                          <MapPinIcon className="flex-shrink-0 w-3 h-3" />
                          <span className="truncate max-w-[120px]">
                            {store.location}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* 3. STORE BASE / FOUNDATION */}
                    <div className="bg-[var(--color-bg-secondary)] px-4 py-3 border-t border-[var(--color-border-default)] mt-auto">
                      <div className="flex items-center justify-between">
                        {/* Product Count Badge */}
                        <div className="flex items-center gap-1.5 bg-[var(--color-bg-surface)] px-2.5 py-1 rounded-full border border-[var(--color-border-default)] shadow-sm">
                          <ShoppingBagIcon
                            className="text-[var(--color-brand-primary)] w-3 h-3"
                          />
                          <span className="text-xs font-bold text-[var(--color-text-primary)]">
                            {store.products_count}
                          </span>
                        </div>

                        {/* Visit Arrow Button */}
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
                Try adjusting your search terms or location.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StoreByNiche;