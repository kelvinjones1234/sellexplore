"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  ChevronRightIcon,
  FlameIcon,
  GiftIcon,
  GlobeIcon,
  PackageIcon,
  ShoppingBagIcon,
  SparklesIcon,
  StarIcon,
  StoreIcon,
  TagIcon,
  ZapIcon,
} from "@/src/components/icons";
import type {
  ExploreBannerItem,
  ExploreFeaturedProduct,
  ExploreNiche,
  ExploreStore,
} from "@/src/actions/explore.actions";
import type {
  ExploreConfigDTO,
  ExploreSectionKey,
} from "@/src/lib/admin/explore-shared";
import { getProductUrl, getStoreUrl } from "@/src/lib/site";
import ExploreMidBannersCarousel from "./explore-mid-banners-carousel";

interface ShopConstellationLandingProps {
  config: ExploreConfigDTO;
  niches: ExploreNiche[];
  featuredStores: ExploreStore[];
  featuredProducts: ExploreFeaturedProduct[];
  banners: ExploreBannerItem[];
}

function getCategoryIcon(slug: string, iconKey?: string | null) {
  switch (iconKey) {
    case "star":
      return { Icon: StarIcon, colorClass: "text-[#c06c52]" };
    case "package":
      return { Icon: PackageIcon, colorClass: "text-[#332f2d]" };
    case "shopping-bag":
      return { Icon: ShoppingBagIcon, colorClass: "text-[var(--shop-accent)]" };
    case "store":
      return { Icon: StoreIcon, colorClass: "text-[#5c7457]" };
    case "sparkles":
      return { Icon: SparklesIcon, colorClass: "text-[var(--shop-accent)]" };
    case "flame":
      return { Icon: FlameIcon, colorClass: "text-[#c2410c]" };
    case "zap":
      return { Icon: ZapIcon, colorClass: "text-[#332f2d]" };
    case "gift":
      return { Icon: GiftIcon, colorClass: "text-[#c06c52]" };
    case "globe":
      return { Icon: GlobeIcon, colorClass: "text-[#5c7457]" };
    case "tag":
      return { Icon: TagIcon, colorClass: "text-black" };
    default:
      break;
  }
  if (slug.includes("beauty")) {
    return { Icon: StarIcon, colorClass: "text-[#c06c52]" };
  }
  if (slug.includes("electronic") || slug.includes("gadget")) {
    return { Icon: PackageIcon, colorClass: "text-[#332f2d]" };
  }
  if (slug.includes("fashion") || slug.includes("apparel")) {
    return { Icon: ShoppingBagIcon, colorClass: "text-[var(--shop-accent)]" };
  }
  if (slug.includes("food") || slug.includes("grocer")) {
    return { Icon: StoreIcon, colorClass: "text-[#5c7457]" };
  }
  return { Icon: TagIcon, colorClass: "text-black" };
}

function splitNiche(raw: string): { name: string; description: string } {
  const [name, ...rest] = raw.split(";");
  return {
    name: name.trim(),
    description: rest.join(";").trim(),
  };
}

function formatNaira(value: string | number): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "₦0";
  return `₦${num.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

export default function ShopConstellationLanding({
  config,
  niches,
  featuredStores,
  featuredProducts,
  banners,
}: ShopConstellationLandingProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const storeRailRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [activePill, setActivePill] = useState<string>("all");

  const topBanners = useMemo(
    () => banners.filter((b) => b.placement === "TOP_BAR"),
    [banners],
  );
  const midBanners = useMemo(
    () => banners.filter((b) => b.placement === "MID_PAGE"),
    [banners],
  );
  const categoryBanners = useMemo(
    () => banners.filter((b) => b.placement === "CATEGORY_HEADER"),
    [banners],
  );

  const constellationCards = featuredProducts.slice(0, config.maxHeroProducts);
  const popularProducts = featuredProducts.slice(0, config.maxSpotlightProducts);
  const visibleStores = featuredStores.slice(0, config.maxFeaturedStores);

  const leadDepartment = useMemo(() => {
    if (niches.length === 0) return null;
    if (config.editorialCategorySlug) {
      const matched = niches.find(
        (n) => n.slug === config.editorialCategorySlug,
      );
      if (matched) return matched;
    }
    return niches[0];
  }, [niches, config.editorialCategorySlug]);

  const editorialProducts = useMemo(() => {
    if (!leadDepartment) return featuredProducts.slice(0, 4);
    const matching = featuredProducts.filter(
      (p) => p.category_slug === leadDepartment.slug,
    );
    const pool = matching.length > 0 ? matching : featuredProducts;
    return pool.slice(0, 4);
  }, [leadDepartment, featuredProducts]);

  const isFiltering = query.trim().length > 0 || activePill !== "all";

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return featuredProducts.filter((product) => {
      if (activePill === "deals" && !product.has_discount) {
        return false;
      }
      if (activePill !== "all" && activePill !== "deals") {
        const keywords = activePill.split("-").filter((w) => w.length > 2);
        const matchesDept =
          product.category_slug === activePill ||
          keywords.some(
            (kw) =>
              product.name.toLowerCase().includes(kw) ||
              product.store_name.toLowerCase().includes(kw),
          );
        if (!matchesDept) return false;
      }
      if (q) {
        const haystack =
          `${product.name} ${product.store_name} ${product.category_slug ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [featuredProducts, query, activePill]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resultsEl = document.getElementById("discovery-results");
    if (resultsEl) {
      resultsEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollStoreRail = () => {
    storeRailRef.current?.scrollBy({ left: 300, behavior: "smooth" });
  };

  const renderSection = (key: ExploreSectionKey) => {
    const setting = config.sections[key];
    if (!setting?.enabled) return null;

    switch (key) {
      case "hero":
        return (
          <React.Fragment key={key}>
            <section className="pt-2 sm:pt-4 lg:pt-10 pb-6">
              {/* Floating Product Cards Constellation */}
              {constellationCards.length > 0 && (
                <>
                  <div className="hidden md:grid grid-cols-5 gap-3 items-end mb-10">
                    {constellationCards.map((product, index) => {
                      const offsets = [
                        "-translate-y-2",
                        "translate-y-2",
                        "-translate-y-4",
                        "translate-y-1",
                        "-translate-y-2",
                      ];

                      return (
                        <Link
                          key={product.id}
                          href={getProductUrl(product.store_slug, product.slug)}
                          className={`group rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3 transition-transform duration-200 hover:-translate-y-2 ${
                            offsets[index % offsets.length]
                          }`}
                        >
                          <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10 flex items-center justify-center">
                            {product.thumbnail ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={product.thumbnail}
                                alt={product.name}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <PackageIcon className="w-6 h-6 text-[#787574]" />
                            )}
                          </div>
                          <div className="px-1.5 pt-2.5">
                            <p className="text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                              {product.name}
                            </p>
                            <div className="flex items-center justify-between gap-1.5 mt-0.5 text-[11px] text-[#787574]">
                              <span className="truncate">
                                {product.store_name}
                              </span>
                              <span className="text-black font-medium tabular-nums shrink-0">
                                {formatNaira(
                                  product.has_discount && product.discount_price
                                    ? product.discount_price
                                    : product.price,
                                )}
                              </span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>

                  {/* Mobile Constellation Strip */}
                  <div className="md:hidden overflow-x-auto py-5 mb-4 no-scrollbar snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 -mx-3 sm:-mx-6">
                    <div className="flex items-center gap-3 w-max mx-auto px-4 sm:px-6">
                      {constellationCards.map((product, index) => {
                        const mobileOffset =
                          index % 2 === 0
                            ? "-translate-y-1.5 -rotate-[1.5deg]"
                            : "translate-y-1.5 rotate-[1.5deg]";

                        return (
                          <Link
                            key={product.id}
                            href={getProductUrl(product.store_slug, product.slug)}
                            className={`w-[144px] shrink-0 snap-start rounded-[20px] bg-white shadow-[var(--shop-shadow-card)] p-1.5 pb-2.5 transition-transform active:scale-[0.96] ${mobileOffset}`}
                          >
                            <div className="aspect-square w-full rounded-[14px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10 flex items-center justify-center">
                              {product.thumbnail ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={product.thumbnail}
                                  alt={product.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <PackageIcon className="w-5 h-5 text-[#787574]" />
                              )}
                            </div>
                            <div className="px-1 pt-2">
                              <p className="text-[13px] font-semibold tracking-[-0.014em] text-black truncate">
                                {product.name}
                              </p>
                              <p className="text-[11px] text-[#787574] mt-0.5 tabular-nums truncate">
                                {formatNaira(
                                  product.has_discount && product.discount_price
                                    ? product.discount_price
                                    : product.price,
                                )}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* Optional Hero Banner Image when admin provides heroMediaUrl */}
              {config.heroMediaUrl && constellationCards.length === 0 && (
                <div className="mb-8 rounded-[28px] overflow-hidden ring-1 ring-inset ring-black/10 max-h-[320px] bg-[#f2f4f5]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={config.heroMediaUrl}
                    alt={config.heroHeadline}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Centered Headline / Badge / Subheadline */}
              <div className="text-center mb-6 space-y-2.5">
                {config.heroBadge && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] text-[12px] font-medium tracking-[-0.014em] text-black">
                    {config.heroBadge}
                  </span>
                )}
                <h1 className="text-[36px] sm:text-[48px] font-semibold tracking-[-0.05em] leading-[1.1] text-[var(--shop-accent)] select-none">
                  {config.heroHeadline}
                </h1>
                {config.heroSubheadline && (
                  <p className="text-[15px] sm:text-[17px] text-[#787574] max-w-xl mx-auto tracking-[-0.02em] leading-[1.45]">
                    {config.heroSubheadline}
                  </p>
                )}
                {(config.heroPrimaryCtaLabel || config.heroSecondaryCtaLabel) && (
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                    {config.heroPrimaryCtaLabel && config.heroPrimaryCtaUrl && (
                      <Link
                        href={config.heroPrimaryCtaUrl}
                        className="rounded-full bg-[var(--shop-accent)] hover:bg-[var(--shop-accent-hover)] text-white shadow-[var(--shop-shadow-accent)] px-5 py-2.5 text-[13.5px] font-medium tracking-[-0.014em] active:scale-[0.96] transition-[transform,background-color]"
                      >
                        {config.heroPrimaryCtaLabel}
                      </Link>
                    )}
                    {config.heroSecondaryCtaLabel &&
                      config.heroSecondaryCtaUrl && (
                        <Link
                          href={config.heroSecondaryCtaUrl}
                          className="rounded-full bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] px-5 py-2.5 text-[13.5px] font-medium tracking-[-0.014em] text-black hover:bg-[#f2f4f5] active:scale-[0.96] transition-[transform,background-color]"
                        >
                          {config.heroSecondaryCtaLabel}
                        </Link>
                      )}
                  </div>
                )}
              </div>

              {/* Pill Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                role="search"
                className="max-w-[580px] mx-auto w-full rounded-full bg-white border border-black/10 py-1 pl-5 pr-1 flex items-center gap-2 focus-within:border-black/25 transition-colors"
              >
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={config.heroSearchPlaceholder}
                  aria-label={config.heroSearchPlaceholder}
                  className="flex-1 min-w-0 bg-transparent text-[16px] font-normal tracking-[-0.031em] leading-[1.33] text-black placeholder:text-[#787574] focus:outline-none py-2.5"
                />
                <button
                  type="submit"
                  aria-label="Search marketplace"
                  className="w-12 h-12 rounded-full bg-[var(--shop-accent)] hover:bg-[var(--shop-accent-hover)] text-white shadow-[var(--shop-shadow-accent)] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[transform,background-color] cursor-pointer"
                >
                  <ArrowRightIcon className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </form>

              {/* Centered Category Pills Row */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActivePill("all")}
                  className={`rounded-full bg-white border py-1.5 pl-2 pr-4 inline-flex items-center gap-2 text-[14px] sm:text-[16px] font-normal tracking-[-0.031em] leading-[1.33] text-black shadow-[var(--shop-shadow-pill)] hover:shadow-[var(--shop-shadow-card)] transition-[transform,box-shadow,border-color] active:scale-[0.96] cursor-pointer ${
                    activePill === "all"
                      ? "border-black"
                      : "border-[#ebebeb]"
                  }`}
                >
                  <span className="w-7 h-7 rounded-full bg-[#f2f4f5] flex items-center justify-center text-black">
                    <StoreIcon className="w-4 h-4" strokeWidth={1.5} />
                  </span>
                  <span>All</span>
                </button>

                {niches.map((dept) => {
                  const name = splitNiche(dept.niche).name;
                  const { Icon, colorClass } = getCategoryIcon(
                    dept.slug,
                    dept.icon,
                  );
                  const isActive = activePill === dept.slug;

                  return (
                    <button
                      key={dept.slug}
                      type="button"
                      onClick={() => setActivePill(dept.slug)}
                      className={`rounded-full bg-white border py-1.5 pl-2 pr-4 inline-flex items-center gap-2 text-[14px] sm:text-[16px] font-normal tracking-[-0.031em] leading-[1.33] text-black shadow-[var(--shop-shadow-pill)] hover:shadow-[var(--shop-shadow-card)] transition-[transform,box-shadow,border-color] active:scale-[0.96] cursor-pointer ${
                        isActive ? "border-black" : "border-[#ebebeb]"
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full bg-[#f2f4f5] flex items-center justify-center ${colorClass}`}
                      >
                        <Icon className="w-4 h-4" strokeWidth={1.5} />
                      </span>
                      <span>{name}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setActivePill("deals")}
                  className={`rounded-full bg-white border py-1.5 pl-2 pr-4 inline-flex items-center gap-2 text-[14px] sm:text-[16px] font-normal tracking-[-0.031em] leading-[1.33] text-black shadow-[var(--shop-shadow-pill)] hover:shadow-[var(--shop-shadow-card)] transition-[transform,box-shadow,border-color] active:scale-[0.96] cursor-pointer ${
                    activePill === "deals"
                      ? "border-black"
                      : "border-[#ebebeb]"
                  }`}
                >
                  <span className="w-7 h-7 rounded-full bg-[#f2f4f5] flex items-center justify-center text-[var(--shop-accent)]">
                    <TagIcon className="w-4 h-4" strokeWidth={1.5} />
                  </span>
                  <span>Deals</span>
                </button>
              </div>
            </section>

            {/* Live Search / Category Pill Results */}
            {isFiltering && (
              <section id="discovery-results" className="mt-10 scroll-mt-8">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                    {query.trim()
                      ? `Results for "${query.trim()}"`
                      : "Filtered picks"}{" "}
                    <span className="text-[#787574] font-normal text-[14px] tracking-[-0.014em] ml-1 tabular-nums">
                      ({filteredProducts.length})
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setActivePill("all");
                    }}
                    className="rounded-full bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] px-4 py-1.5 text-[12px] font-semibold tracking-[-0.017em] text-black hover:bg-[#f2f4f5] active:scale-[0.96] transition-[transform,background-color] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-10 text-center">
                    <p className="text-[16px] font-medium tracking-[-0.031em] text-black">
                      No matching products found
                    </p>
                    <p className="text-[14px] tracking-[-0.014em] text-[#787574] mt-1">
                      Try a different keyword or browse another category pill.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {filteredProducts.map((product) => (
                      <Link
                        key={product.id}
                        href={getProductUrl(product.store_slug, product.slug)}
                        className="group rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3.5 transition-transform duration-200 hover:-translate-y-1"
                      >
                        <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10 flex items-center justify-center">
                          {product.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.thumbnail}
                              alt={product.name}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <PackageIcon className="w-6 h-6 text-[#787574]" />
                          )}
                        </div>
                        <div className="px-2 pt-3">
                          <p className="text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                            {product.name}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[12px] tracking-[-0.017em] text-[#787574]">
                            <span className="truncate">{product.store_name}</span>
                            <span className="text-black font-medium tabular-nums shrink-0">
                              {formatNaira(
                                product.has_discount && product.discount_price
                                  ? product.discount_price
                                  : product.price,
                              )}
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}
          </React.Fragment>
        );

      case "top_banners":
        if (topBanners.length === 0) return null;
        return (
          <section
            key={key}
            aria-label={setting.heading || "Announcements"}
            className={
              topBanners.length > 1
                ? "mt-6 grid grid-cols-1 lg:grid-cols-2 gap-3"
                : "mt-6"
            }
          >
            {topBanners.map((banner) => (
              <Link
                key={banner.id}
                href={banner.link || "/explore"}
                className="group block rounded-[22px] sm:rounded-[24px] bg-white border border-black/[0.06] shadow-[var(--shop-shadow-pill)] hover:shadow-[var(--shop-shadow-card)] hover:border-black/10 p-3.5 sm:px-5 sm:py-4 transition-[box-shadow,border-color,transform] duration-150 active:scale-[0.99]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    {banner.file_url ? (
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-[14px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10 shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={banner.file_url}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-[14px] bg-[var(--shop-accent)]/10 text-[var(--shop-accent)] flex items-center justify-center shrink-0">
                        <SparklesIcon className="w-5 h-5" strokeWidth={1.75} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] leading-[1.3] text-black line-clamp-2 sm:line-clamp-1">
                        {banner.caption}
                      </p>
                      {banner.subcaption && (
                        <p className="mt-0.5 text-[12.5px] sm:text-[13px] leading-[1.4] text-[#787574] line-clamp-2 sm:line-clamp-1">
                          {banner.subcaption}
                        </p>
                      )}
                    </div>
                  </div>

                  <span className="inline-flex items-center justify-between sm:justify-center gap-2 w-full sm:w-auto min-h-[40px] rounded-full bg-[#f2f4f5] group-hover:bg-[var(--shop-accent)] text-black group-hover:text-white px-4 py-2 text-[13px] font-semibold tracking-[-0.014em] shrink-0 transition-[background-color,color] duration-150">
                    <span>{banner.cta_label || "Explore"}</span>
                    <ArrowRightIcon
                      className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      strokeWidth={2}
                    />
                  </span>
                </div>
              </Link>
            ))}
          </section>
        );

      case "featured_stores":
        if (visibleStores.length === 0 && config.hideEmptySections) {
          return null;
        }
        return (
          <section key={key} id="featured-stores" className="mt-16 scroll-mt-8 relative">
            <Link
              href="/explore/stores"
              className="inline-flex items-center gap-1.5 mb-6 group"
            >
              <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                {setting.heading}
              </h2>
              <ChevronRightIcon
                className="w-4 h-4 text-black transition-transform group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </Link>

            {visibleStores.length === 0 ? (
              <div className="rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-8 text-center">
                <p className="text-[15px] font-semibold text-black">
                  No featured stores right now
                </p>
                <p className="text-[13px] text-[#787574] mt-1">
                  Check back soon as new independent merchants go live.
                </p>
              </div>
            ) : (
              <div className="relative">
                <div
                  ref={storeRailRef}
                  className="flex overflow-x-auto gap-3 pb-4 no-scrollbar snap-x snap-mandatory -mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:scroll-px-0"
                >
                  {visibleStores.map((store) => {
                    const nicheName = splitNiche(store.niche).name;
                    const primaryImage =
                      store.logo || store.swatches?.[0] || null;

                    return (
                      <Link
                        key={store.id}
                        href={getStoreUrl(store.slug)}
                        className="group w-[260px] sm:w-[285px] shrink-0 snap-start rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3.5 transition-transform duration-200 hover:-translate-y-1"
                      >
                        <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10 flex items-center justify-center">
                          {primaryImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={primaryImage}
                              alt={store.store_name}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <StoreIcon className="w-8 h-8 text-[#787574]" />
                          )}
                        </div>

                        <div className="px-2 pt-3">
                          <p className="text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                            {store.store_name}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] tracking-[-0.017em] text-[#787574] tabular-nums">
                            <span className="truncate">{nicheName}</span>
                            <span>·</span>
                            <span className="shrink-0">
                              {store.products_count}{" "}
                              {store.products_count === 1 ? "item" : "items"}
                            </span>
                          </div>

                          {store.swatches && store.swatches.length > 0 && (
                            <div className="mt-3 flex items-center gap-[2px]">
                              {store.swatches.slice(0, 4).map((swatch, idx) => (
                                <div
                                  key={idx}
                                  className="w-12 h-12 rounded-[12px] overflow-hidden bg-[#f2f4f5] shrink-0"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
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

                <button
                  type="button"
                  onClick={scrollStoreRail}
                  aria-label="Scroll featured stores"
                  className="hidden sm:flex w-8 h-8 rounded-full bg-white shadow-[var(--shop-shadow-arrow)] items-center justify-center text-black absolute right-2 top-1/2 -translate-y-1/2 z-10 active:scale-[0.96] transition-transform cursor-pointer"
                >
                  <ChevronRightIcon className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            )}
          </section>
        );

      case "mid_banners":
        return (
          <ExploreMidBannersCarousel
            key={key}
            banners={midBanners}
            heading={setting.heading}
          />
        );

      case "editorial_department": {
        if (!leadDepartment) return null;
        const leadDeptName = splitNiche(leadDepartment.niche).name;

        return (
          <section key={key} className="mt-16 sm:mt-20">
            <Link
              href={`/explore/${leadDepartment.slug}`}
              className="inline-flex items-center gap-1.5 mb-6 group"
            >
              <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                {leadDeptName}
              </h2>
              <ChevronRightIcon
                className="w-4 h-4 text-black transition-transform group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <Link
                href={`/explore/${leadDepartment.slug}`}
                className="lg:col-span-7 relative rounded-[28px] overflow-hidden min-h-[320px] sm:min-h-[420px] bg-black ring-1 ring-inset ring-black/10 group"
              >
                {leadDepartment.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={leadDepartment.imageUrl}
                    alt={leadDeptName}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/20 to-black/10" />
                <div className="relative z-10 p-6 sm:p-8">
                  <p className="text-[24px] sm:text-[32px] font-medium tracking-[-0.04em] leading-[1.15] text-white">
                    {leadDeptName}
                  </p>
                  <p className="mt-1.5 text-[14px] font-normal tracking-[-0.014em] text-white/90">
                    {config.editorialSubtitle}
                  </p>
                </div>
              </Link>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                {editorialProducts.map((product) => (
                  <Link
                    key={product.id}
                    href={getProductUrl(product.store_slug, product.slug)}
                    className="relative aspect-square overflow-hidden bg-[#f2f4f5] rounded-[20px] ring-1 ring-inset ring-black/10 group flex items-center justify-center"
                  >
                    {product.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.thumbnail}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <PackageIcon className="w-6 h-6 text-[#787574]" />
                    )}
                    <span className="absolute bottom-3 left-3 right-3 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-[12px] text-[13px] font-semibold tracking-[-0.014em] leading-none text-black truncate">
                      {product.name}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );
      }

      case "spotlight_products":
        if (popularProducts.length === 0 && config.hideEmptySections) {
          return null;
        }
        return (
          <section key={key} id="popular" className="mt-16 sm:mt-20 scroll-mt-8">
            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 mb-6 group"
            >
              <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                {setting.heading}
              </h2>
              <ChevronRightIcon
                className="w-4 h-4 text-black transition-transform group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </Link>

            {popularProducts.length === 0 ? (
              <div className="rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-8 text-center">
                <p className="text-[15px] font-semibold text-black">
                  No spotlight products listed yet
                </p>
                <p className="text-[13px] text-[#787574] mt-1">
                  Products pinned in Admin Spotlight will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {popularProducts.map((product) => (
                  <Link
                    key={product.id}
                    href={getProductUrl(product.store_slug, product.slug)}
                    className="group rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3.5 transition-transform duration-200 hover:-translate-y-1"
                  >
                    <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10 flex items-center justify-center">
                      {product.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.thumbnail}
                          alt={product.name}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <PackageIcon className="w-6 h-6 text-[#787574]" />
                      )}
                    </div>

                    <div className="px-2 pt-3">
                      <p className="text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                        {product.name}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[12px] tracking-[-0.017em]">
                        <span className="text-[#787574] truncate">
                          {product.store_name}
                        </span>
                        <div className="flex items-baseline gap-1.5 tabular-nums shrink-0">
                          <span className="text-black font-medium">
                            {formatNaira(
                              product.has_discount && product.discount_price
                                ? product.discount_price
                                : product.price,
                            )}
                          </span>
                          {product.has_discount && product.discount_price && (
                            <span className="text-[11px] text-[#787574] line-through">
                              {formatNaira(product.price)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );

      case "categories_grid":
        if (niches.length === 0 && config.hideEmptySections) {
          return null;
        }
        return (
          <section key={key} className="mt-16 sm:mt-20 space-y-5">
            {categoryBanners.map((banner) => (
              <Link
                key={banner.id}
                href={banner.link || "/explore"}
                className="block rounded-[20px] bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] p-4 sm:px-6 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-black truncate">
                    {banner.caption}
                  </p>
                  {banner.subcaption && (
                    <p className="text-[12.5px] text-[#787574] truncate">
                      {banner.subcaption}
                    </p>
                  )}
                </div>
                <span className="text-[13px] font-semibold text-[var(--shop-accent)] shrink-0">
                  {banner.cta_label || "View"} →
                </span>
              </Link>
            ))}

            <div>
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 mb-6 group"
              >
                <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                  {setting.heading}
                </h2>
                <ChevronRightIcon
                  className="w-4 h-4 text-black transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {niches.map((dept) => {
                  const name = splitNiche(dept.niche).name;
                  const { Icon, colorClass } = getCategoryIcon(
                    dept.slug,
                    dept.icon,
                  );

                  return (
                    <Link
                      key={dept.slug}
                      href={`/explore/${dept.slug}`}
                      className="relative aspect-[4/3] rounded-[28px] overflow-hidden bg-white ring-1 ring-inset ring-black/10 group flex items-center justify-center"
                    >
                      {dept.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={dept.imageUrl}
                          alt={name}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#f2f4f5] flex items-center justify-center">
                          <Icon className={`w-10 h-10 ${colorClass}`} />
                        </div>
                      )}
                      <span className="absolute bottom-3 left-3 right-3 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-[12px] text-[13px] md:text-[14px] font-semibold tracking-[-0.014em] leading-none text-black truncate">
                        {name}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case "seller_cta":
        return (
          <section key={key} className="mt-16 sm:mt-20 mb-16 sm:mb-20">
            <div className="rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.04em] leading-[1.2] text-black">
                  {config.sellerCtaTitle}
                </h2>
                <p className="mt-2 text-[16px] font-normal tracking-[-0.031em] leading-[1.33] text-[#787574] max-w-lg">
                  {config.sellerCtaSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href={config.sellerCtaPrimaryUrl}
                  className="rounded-full bg-[var(--shop-accent)] hover:bg-[var(--shop-accent-hover)] text-white shadow-[var(--shop-shadow-accent)] px-6 py-3 text-[14px] font-medium tracking-[-0.014em] active:scale-[0.96] transition-[transform,background-color]"
                >
                  {config.sellerCtaPrimaryLabel}
                </Link>
                <Link
                  href={config.sellerCtaSecondaryUrl}
                  className="rounded-full bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] px-6 py-3 text-[14px] font-medium tracking-[-0.014em] text-black hover:bg-[#f2f4f5] active:scale-[0.96] transition-[transform,background-color]"
                >
                  {config.sellerCtaSecondaryLabel}
                </Link>
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div className="shop-landing font-inter">
      <div className="max-w-[1200px] w-full mx-auto px-3 sm:px-6 lg:px-8 pb-10 sm:pb-14">
        {config.sectionOrder.map((key) => renderSection(key))}
      </div>
    </div>
  );
}
