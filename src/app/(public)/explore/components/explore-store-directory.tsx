"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  MapPinIcon,
  StoreIcon,
  XIcon,
} from "@/src/components/icons";
import type { ExploreStore } from "@/src/actions/explore.actions";
import { getStoreUrl } from "@/src/lib/site";
import { getPrimaryNiche } from "./explore-niche-utils";

export interface ExploreStoreDirectoryProps {
  stores: ExploreStore[];
  totalCount?: number;
  titlePrefix: string;
  titleAccent: string;
  subtitle: string;
  searchPlaceholder: string;
  filterMode: "niche" | "location";
  emptyHeading: string;
  emptyDescription: string;
  secondaryLink?: { href: string; label: string };
}

function getStoreFilterValue(
  store: ExploreStore,
  mode: "niche" | "location",
): string | null {
  if (mode === "niche") {
    return getPrimaryNiche(store.niche);
  }
  const location = store.location?.trim();
  return location || null;
}

/**
 * Shared responsive store directory used by `/explore/stores` and `/explore/[nicheSlug]`.
 */
export default function ExploreStoreDirectory({
  stores,
  titlePrefix,
  titleAccent,
  subtitle,
  searchPlaceholder,
  filterMode,
  emptyHeading,
  emptyDescription,
  secondaryLink,
}: ExploreStoreDirectoryProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");

  const filterOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const store of stores) {
      const value = getStoreFilterValue(store, filterMode);
      if (value) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [stores, filterMode]);

  const filteredStores = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return stores.filter((store) => {
      const filterValue = getStoreFilterValue(store, filterMode);
      if (activeFilter !== "all" && filterValue !== activeFilter) {
        return false;
      }

      if (!normalizedQuery) return true;

      const haystack =
        `${store.store_name} ${store.location ?? ""} ${store.niche ?? ""}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [stores, query, activeFilter, filterMode]);

  const isFiltering = query.trim().length > 0 || activeFilter !== "all";

  const clearFilters = () => {
    setQuery("");
    setActiveFilter("all");
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchInputRef.current?.blur();
    document
      .getElementById("stores-grid")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="min-h-screen surface-canvas">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-8 lg:pt-10 pb-24 sm:pb-28 lg:pb-16">
        {/* Editorial Header */}
        <header className="text-center max-w-[680px] mx-auto mb-5 sm:mb-7">
          <h1 className="type-display !text-[clamp(1.875rem,5.5vw,3rem)] !leading-[1.06] font-semibold tracking-[-0.045em] text-black text-balance">
            {titlePrefix}{" "}
            <span className="text-[var(--color-brand-primary)]">
              {titleAccent}
            </span>
          </h1>
          <p className="mt-2 sm:mt-3 text-[14px] sm:text-[16px] font-normal tracking-[-0.015em] leading-[1.48] text-[var(--color-muted-gray)] text-pretty px-2 sm:px-0">
            {subtitle}
          </p>
        </header>

        {/* Pill Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="max-w-[580px] mx-auto w-full rounded-full bg-white border border-black/10 shadow-[var(--shadow-pill)] py-1 pl-4 sm:pl-5 pr-1 flex items-center gap-1.5 focus-within:border-black/25 transition-colors"
        >
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="flex-1 min-w-0 bg-transparent text-[16px] font-normal tracking-[-0.02em] leading-[1.33] text-black placeholder:text-[var(--color-muted-gray)] focus:outline-none py-2 sm:py-2.5 [&::-webkit-search-cancel-button]:hidden"
          />

          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--color-muted-gray)] hover:text-black hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[transform,color,background-color] duration-150 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-brand-primary)]"
            >
              <XIcon className="w-4 h-4" strokeWidth={2} />
            </button>
          )}

          <button
            type="submit"
            aria-label="Search stores"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white shadow-[var(--shadow-brand-glow)] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[transform,background-color] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            <ArrowRightIcon
              className="w-4 h-4 sm:w-5 sm:h-5"
              strokeWidth={1.75}
            />
          </button>
        </form>

        {/* Filter Rail (single-row snap scroll on mobile, wrapped on md+) */}
        {filterOptions.length > 1 && (
          <div
            role="group"
            aria-label={
              filterMode === "niche"
                ? "Filter stores by category"
                : "Filter stores by city"
            }
            className="mt-4 sm:mt-5 flex overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-3 px-3 scroll-px-3 gap-2 py-1 md:mx-0 md:px-0 md:flex-wrap md:justify-center md:gap-2.5 md:overflow-visible"
          >
            <button
              type="button"
              aria-pressed={activeFilter === "all"}
              onClick={() => setActiveFilter("all")}
              className={`shrink-0 snap-start min-h-[40px] rounded-full border px-3.5 sm:px-4 inline-flex items-center gap-1.5 text-[13px] sm:text-[14px] font-medium tracking-[-0.018em] shadow-[var(--shadow-pill)] active:scale-[0.96] transition-[transform,background-color,border-color,color] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                activeFilter === "all"
                  ? "bg-black text-white border-black"
                  : "bg-white text-black border-[var(--color-faint-border)] hover:border-black/20"
              }`}
            >
              <span>{filterMode === "niche" ? "All" : "All cities"}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  activeFilter === "all"
                    ? "text-white/75"
                    : "text-[var(--color-muted-gray)]"
                }`}
              >
                {stores.length}
              </span>
            </button>

            {filterOptions.map(({ name, count }) => {
              const isActive = activeFilter === name;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveFilter(isActive ? "all" : name)}
                  className={`shrink-0 snap-start min-h-[40px] rounded-full border px-3.5 sm:px-4 inline-flex items-center gap-1.5 text-[13px] sm:text-[14px] font-medium tracking-[-0.018em] shadow-[var(--shadow-pill)] active:scale-[0.96] transition-[transform,background-color,border-color,color] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                    isActive
                      ? "bg-black text-white border-black"
                      : "bg-white text-black border-[var(--color-faint-border)] hover:border-black/20"
                  }`}
                >
                  <span className="whitespace-nowrap">{name}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive
                        ? "text-white/75"
                        : "text-[var(--color-muted-gray)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active Results Header */}
        <div
          id="stores-grid"
          className="mt-6 sm:mt-8 mb-3.5 sm:mb-5 flex items-center justify-between gap-3 scroll-mt-6"
        >
          <p className="text-[13px] sm:text-[14px] font-medium tracking-[-0.015em] text-[var(--color-slate-ink)]">
            <span className="font-semibold text-black tabular-nums">
              {filteredStores.length}
            </span>{" "}
            {filteredStores.length === 1 ? "storefront" : "storefronts"}
            {activeFilter !== "all" ? ` in ${activeFilter}` : ""}
            {query.trim() ? ` matching “${query.trim()}”` : ""}
          </p>

          {isFiltering && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[40px] rounded-full bg-white border border-[var(--color-faint-border)] shadow-[var(--shadow-pill)] px-3.5 text-[12px] font-semibold tracking-[-0.015em] text-black hover:bg-white/80 active:scale-[0.96] transition-[transform,background-color] duration-150 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Stores Grid */}
        {filteredStores.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-3">
            {filteredStores.map((store) => {
              const nicheName = getPrimaryNiche(store.niche);
              const primaryImage = store.logo || store.swatches?.[0] || null;
              const swatches = store.swatches?.slice(0, 4) ?? [];

              return (
                <Link
                  key={store.id}
                  href={getStoreUrl(store.slug)}
                  className="group flex flex-col rounded-[20px] md:rounded-[28px] bg-white shadow-[var(--shadow-card)] p-1.5 pb-2.5 md:p-2 md:pb-3.5 transition-[transform,box-shadow] duration-150 ease-out md:hover:-translate-y-1 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
                >
                  <div className="aspect-square w-full rounded-[14px] md:rounded-[20px] overflow-hidden bg-[var(--color-canvas-mist)] outline outline-1 -outline-offset-1 outline-black/10 flex items-center justify-center">
                    {primaryImage ? (
                      <img
                        src={primaryImage}
                        alt={store.store_name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:group-hover:scale-100"
                      />
                    ) : (
                      <StoreIcon
                        aria-hidden="true"
                        className="w-7 h-7 md:w-8 md:h-8 text-[var(--color-muted-gray)]"
                      />
                    )}
                  </div>

                  <div className="px-1.5 md:px-2 pt-2 md:pt-3 flex-1 flex flex-col min-w-0">
                    <h2 className="text-[13px] md:text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                      {store.store_name}
                    </h2>

                    <div className="mt-0.5 flex items-center gap-1 text-[11px] tracking-[-0.017em] text-[var(--color-muted-gray)] tabular-nums min-w-0">
                      {nicheName && (
                        <>
                          <span className="truncate">{nicheName}</span>
                          <span aria-hidden="true" className="shrink-0">
                            ·
                          </span>
                        </>
                      )}
                      <span className="shrink-0">
                        {store.products_count}{" "}
                        {store.products_count === 1 ? "item" : "items"}
                      </span>
                    </div>

                    {store.location && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] tracking-[-0.014em] text-[var(--color-muted-gray)] min-w-0">
                        <MapPinIcon
                          aria-hidden="true"
                          className="w-3 h-3 shrink-0"
                        />
                        <span className="truncate">{store.location}</span>
                      </div>
                    )}

                    {swatches.length > 0 && (
                      <div className="mt-auto pt-2.5 grid grid-cols-4 gap-[2px]">
                        {swatches.map((swatch, idx) => (
                          <div
                            key={`${store.id}-swatch-${idx}`}
                            className="aspect-square w-full rounded-[8px] md:rounded-[11px] overflow-hidden bg-[var(--color-canvas-mist)] outline outline-1 -outline-offset-1 outline-black/10"
                          >
                            <img
                              src={swatch}
                              alt=""
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          /* Empty State */
          <div className="p-8 sm:p-12 text-center max-w-md mx-auto mt-4">
            <div className="w-12 h-12 rounded-full bg-[var(--color-canvas-mist)] flex items-center justify-center mx-auto mb-3.5">
              <StoreIcon
                aria-hidden="true"
                className="w-6 h-6 text-[var(--color-muted-gray)]"
              />
            </div>
            <h2 className="text-[16px] sm:text-[18px] font-semibold tracking-[-0.03em] text-black">
              {isFiltering ? "No matching stores" : emptyHeading}
            </h2>
            <p className="mt-1.5 text-[13px] sm:text-[14px] tracking-[-0.014em] text-[var(--color-muted-gray)] text-pretty">
              {isFiltering
                ? "Try another store name, city, or filter."
                : emptyDescription}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {isFiltering ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="btn-brand-pill min-h-[42px] px-5 text-[13.5px] font-medium tracking-[-0.014em] hover:bg-[var(--color-brand-hover)] active:scale-[0.96] transition-[transform,background-color] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
                >
                  Show all stores
                </button>
              ) : (
                <Link
                  href={secondaryLink?.href ?? "/explore"}
                  className="btn-brand-pill inline-flex items-center justify-center min-h-[42px] px-5 text-[13.5px] font-medium tracking-[-0.014em] hover:bg-[var(--color-brand-hover)] active:scale-[0.96] transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
                >
                  {secondaryLink?.label ?? "Back to Explore"}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
