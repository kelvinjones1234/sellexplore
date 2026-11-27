"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
  ExploreFeaturedProduct,
  ExploreNiche,
  ExploreStore,
} from "@/src/actions/explore.actions";
import { getProductUrl, getStoreUrl } from "@/src/lib/site";

interface ShopConstellationLandingProps {
  niches: ExploreNiche[];
  featuredStores: ExploreStore[];
  featuredProducts: ExploreFeaturedProduct[];
}

interface DisplayProduct extends ExploreFeaturedProduct {
  isDemo?: boolean;
  departmentSlug?: string;
  rating?: string;
  reviewCount?: number;
}

interface DisplayStore extends ExploreStore {
  isDemo?: boolean;
  heroImage?: string;
  rating?: string;
  reviewCount?: number;
  swatches?: string[];
}

const FALLBACK_DEPARTMENTS: ExploreNiche[] = [
  {
    niche: "Fashion & Apparel; Clothing, footwear, and fashion accessories.",
    total: 0,
    slug: "fashion-apparel",
  },
  {
    niche: "Beauty & Personal Care; Skincare, cosmetics, haircare, and fragrances.",
    total: 0,
    slug: "beauty-personal-care",
  },
  {
    niche: "Electronics & Gadgets; Phones, laptops, audio devices, and tech accessories.",
    total: 0,
    slug: "electronics-gadgets",
  },
  {
    niche: "Food & Groceries; Fresh produce, snacks, beverages, and pantry staples.",
    total: 0,
    slug: "food-groceries",
  },
];

const FALLBACK_PRODUCTS: DisplayProduct[] = [
  {
    id: "demo-1",
    slug: "tailored-linen-blazer",
    name: "Tailored Linen Blazer",
    store_name: "Eko Atelier",
    store_slug: "eko-atelier",
    thumbnail:
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&h=600&fit=crop&auto=format",
    price: "42000.00",
    discount_price: null,
    has_discount: false,
    discount_percentage: 0,
    isDemo: true,
    departmentSlug: "fashion-apparel",
    rating: "4.9",
    reviewCount: 142,
  },
  {
    id: "demo-2",
    slug: "radiance-serum",
    name: "Botanical Glow Serum",
    store_name: "Lumina Skin",
    store_slug: "lumina-skin",
    thumbnail:
      "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=600&h=600&fit=crop&auto=format",
    price: "18500.00",
    discount_price: "14500.00",
    has_discount: true,
    discount_percentage: 22,
    isDemo: true,
    departmentSlug: "beauty-personal-care",
    rating: "4.8",
    reviewCount: 98,
  },
  {
    id: "demo-3",
    slug: "studio-anc-headphones",
    name: "Studio Wireless Audio",
    store_name: "Pulse Gadgets",
    store_slug: "pulse-gadgets",
    thumbnail:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop&auto=format",
    price: "95000.00",
    discount_price: "76000.00",
    has_discount: true,
    discount_percentage: 20,
    isDemo: true,
    departmentSlug: "electronics-gadgets",
    rating: "4.9",
    reviewCount: 215,
  },
  {
    id: "demo-4",
    slug: "artisan-roast-coffee",
    name: "Single Origin Coffee",
    store_name: "Savanna Pantry",
    store_slug: "savanna-pantry",
    thumbnail:
      "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600&h=600&fit=crop&auto=format",
    price: "14000.00",
    discount_price: "11900.00",
    has_discount: true,
    discount_percentage: 15,
    isDemo: true,
    departmentSlug: "food-groceries",
    rating: "4.9",
    reviewCount: 74,
  },
  {
    id: "demo-5",
    slug: "court-leather-sneakers",
    name: "Minimalist Court Sneakers",
    store_name: "Eko Atelier",
    store_slug: "eko-atelier",
    thumbnail:
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&h=600&fit=crop&auto=format",
    price: "58000.00",
    discount_price: "46400.00",
    has_discount: true,
    discount_percentage: 20,
    isDemo: true,
    departmentSlug: "fashion-apparel",
    rating: "4.8",
    reviewCount: 164,
  },
  {
    id: "demo-6",
    slug: "smart-fitness-watch",
    name: "Series 4 Smart Watch",
    store_name: "Pulse Gadgets",
    store_slug: "pulse-gadgets",
    thumbnail:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=600&fit=crop&auto=format",
    price: "68000.00",
    discount_price: null,
    has_discount: false,
    discount_percentage: 0,
    isDemo: true,
    departmentSlug: "electronics-gadgets",
    rating: "4.7",
    reviewCount: 89,
  },
  {
    id: "demo-7",
    slug: "botanical-body-oil",
    name: "Cold-Pressed Body Oil",
    store_name: "Lumina Skin",
    store_slug: "lumina-skin",
    thumbnail:
      "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=600&h=600&fit=crop&auto=format",
    price: "16000.00",
    discount_price: null,
    has_discount: false,
    discount_percentage: 0,
    isDemo: true,
    departmentSlug: "beauty-personal-care",
    rating: "4.9",
    reviewCount: 112,
  },
  {
    id: "demo-8",
    slug: "structured-leather-tote",
    name: "Everyday Leather Tote",
    store_name: "Eko Atelier",
    store_slug: "eko-atelier",
    thumbnail:
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600&h=600&fit=crop&auto=format",
    price: "36500.00",
    discount_price: null,
    has_discount: false,
    discount_percentage: 0,
    isDemo: true,
    departmentSlug: "fashion-apparel",
    rating: "4.8",
    reviewCount: 63,
  },
];

const FALLBACK_STORES: DisplayStore[] = [
  {
    id: "demo-store-1",
    store_name: "Eko Atelier",
    slug: "eko-atelier",
    logo: null,
    location: "Lagos",
    niche: "Fashion & Apparel",
    products_count: 42,
    isDemo: true,
    heroImage:
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&h=600&fit=crop&auto=format",
    rating: "4.9",
    reviewCount: 310,
    swatches: [
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=160&h=160&fit=crop&auto=format",
    ],
  },
  {
    id: "demo-store-2",
    store_name: "Lumina Skin",
    slug: "lumina-skin",
    logo: null,
    location: "Lagos",
    niche: "Beauty & Personal Care",
    products_count: 24,
    isDemo: true,
    heroImage:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=600&fit=crop&auto=format",
    rating: "4.9",
    reviewCount: 245,
    swatches: [
      "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=160&h=160&fit=crop&auto=format",
    ],
  },
  {
    id: "demo-store-3",
    store_name: "Pulse Gadgets",
    slug: "pulse-gadgets",
    logo: null,
    location: "Abuja",
    niche: "Electronics & Gadgets",
    products_count: 38,
    isDemo: true,
    heroImage:
      "https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=600&h=600&fit=crop&auto=format",
    rating: "4.8",
    reviewCount: 194,
    swatches: [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=160&h=160&fit=crop&auto=format",
    ],
  },
  {
    id: "demo-store-4",
    store_name: "Savanna Pantry",
    slug: "savanna-pantry",
    logo: null,
    location: "Port Harcourt",
    niche: "Food & Groceries",
    products_count: 19,
    isDemo: true,
    heroImage:
      "https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&h=600&fit=crop&auto=format",
    rating: "4.9",
    reviewCount: 128,
    swatches: [
      "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=160&h=160&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=160&h=160&fit=crop&auto=format",
    ],
  },
];

const EDITORIAL_TILES = [
  {
    label: "Outerwear",
    image:
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=500&h=500&fit=crop&auto=format",
  },
  {
    label: "Footwear",
    image:
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=500&h=500&fit=crop&auto=format",
  },
  {
    label: "Leather Bags",
    image:
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=500&h=500&fit=crop&auto=format",
  },
  {
    label: "Essentials",
    image:
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=500&h=500&fit=crop&auto=format",
  },
];

function getDepartmentImage(slug: string): string {
  if (slug.includes("beauty")) {
    return "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=600&fit=crop&auto=format";
  }
  if (slug.includes("electronic") || slug.includes("gadget")) {
    return "https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=600&h=600&fit=crop&auto=format";
  }
  if (slug.includes("fashion") || slug.includes("apparel")) {
    return "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&h=600&fit=crop&auto=format";
  }
  if (slug.includes("food") || slug.includes("grocer")) {
    return "https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&h=600&fit=crop&auto=format";
  }
  return "/image6.jpg";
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
  niches,
  featuredStores,
  featuredProducts,
}: ShopConstellationLandingProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const storeRailRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [activePill, setActivePill] = useState<string>("all");

  const departments = niches.length > 0 ? niches : FALLBACK_DEPARTMENTS;
  const productsSource: DisplayProduct[] =
    featuredProducts.length > 0 ? featuredProducts : FALLBACK_PRODUCTS;
  const storesSource: DisplayStore[] =
    featuredStores.length > 0
      ? featuredStores.map((s, idx) => ({
          ...s,
          heroImage: s.logo || getDepartmentImage(s.niche.toLowerCase()),
          rating: "4.9",
          reviewCount: 40 + idx * 17,
          swatches: FALLBACK_STORES[idx % FALLBACK_STORES.length].swatches,
        }))
      : FALLBACK_STORES;

  const constellationCards = productsSource.slice(0, 5);
  const popularProducts = productsSource.slice(0, 8);
  const leadDepartment = departments[0];
  const leadDeptName = splitNiche(leadDepartment.niche).name;

  const isFiltering = query.trim().length > 0 || activePill !== "all";

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return productsSource.filter((product) => {
      if (activePill === "deals" && !product.has_discount) {
        return false;
      }
      if (activePill !== "all" && activePill !== "deals") {
        const keywords = activePill.split("-").filter((w) => w.length > 2);
        const matchesDept =
          product.category_slug === activePill ||
          product.departmentSlug === activePill ||
          keywords.some(
            (kw) =>
              product.name.toLowerCase().includes(kw) ||
              product.store_name.toLowerCase().includes(kw),
          );
        if (!matchesDept) return false;
      }
      if (q) {
        const haystack =
          `${product.name} ${product.store_name} ${product.departmentSlug ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [productsSource, query, activePill]);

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

  return (
    <div className="shop-landing font-inter">
      <div className="max-w-[1200px] w-full mx-auto px-3 sm:px-6 lg:px-8 pb-10 sm:pb-14">
        {/* HERO CONSTELLATION + WORDMARK + SEARCH + CATEGORY PILLS */}
        <section className="pt-2 sm:pt-4 lg:pt-10 pb-6">
              {/* Floating Product Cards Constellation */}
              <div className="hidden md:grid grid-cols-5 gap-3 items-end mb-10">
                {constellationCards.map((product, index) => {
                  const offsets = [
                    "-translate-y-2",
                    "translate-y-2",
                    "-translate-y-4",
                    "translate-y-1",
                    "-translate-y-2",
                  ];
                  const href = product.isDemo
                    ? "/explore/stores"
                    : getProductUrl(product.store_slug, product.slug);

                  return (
                    <Link
                      key={product.id}
                      href={href}
                      className={`group rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3 transition-transform duration-200 hover:-translate-y-2 ${
                        offsets[index % offsets.length]
                      }`}
                    >
                      <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={product.thumbnail || "/image1.jpg"}
                          alt={product.name}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="px-1.5 pt-2.5">
                        <p className="text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                          {product.store_name}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5 text-[9px] tracking-[-0.058em] text-[#787574]">
                          <span className="inline-flex items-center gap-0.5 text-black">
                            <StarIcon className="w-2.5 h-2.5" strokeWidth={1.5} />
                            <span>{product.rating ?? "4.9"}</span>
                          </span>
                          <span>({product.reviewCount ?? 94})</span>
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
                    const href = product.isDemo
                      ? "/explore/stores"
                      : getProductUrl(product.store_slug, product.slug);
                    const mobileOffset =
                      index % 2 === 0
                        ? "-translate-y-1.5 -rotate-[1.5deg]"
                        : "translate-y-1.5 rotate-[1.5deg]";

                    return (
                      <Link
                        key={product.id}
                        href={href}
                        className={`w-[144px] shrink-0 snap-start rounded-[20px] bg-white shadow-[var(--shop-shadow-card)] p-1.5 pb-2.5 transition-transform active:scale-[0.96] ${mobileOffset}`}
                      >
                        <div className="aspect-square w-full rounded-[14px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={product.thumbnail || "/image1.jpg"}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="px-1 pt-2">
                          <p className="text-[13px] font-semibold tracking-[-0.014em] text-black truncate">
                            {product.store_name}
                          </p>
                          <p className="text-[10px] text-[#787574] mt-0.5 tabular-nums flex items-center gap-0.5">
                            <span className="inline-flex items-center gap-0.5 text-black">
                              <StarIcon aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
                              <span>{product.rating ?? "4.9"}</span>
                            </span>
                            <span>({product.reviewCount ?? 94})</span>
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Centered Wordmark (Single Brand Orange Accent) */}
              <div className="text-center mb-6">
                <h1 className="text-[36px] sm:text-[48px] font-semibold tracking-[-0.05em] leading-[1.1] text-[var(--shop-accent)] select-none">
                  sellexplore
                </h1>
              </div>

              {/* Pill Search Bar with 48px Brand Orange Submit */}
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
                  placeholder="What are you shopping for today?"
                  aria-label="What are you shopping for today?"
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

                {departments.map((dept) => {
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

            {/* 4. LIVE FILTERED RESULTS (when searching or filtering by category pill) */}
            {isFiltering && (
              <section id="discovery-results" className="mt-10 scroll-mt-8">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                    {query.trim()
                      ? `Results for "${query.trim()}"`
                      : "Filtered picks"}{" "}
                    <span className="text-[#787574] font-normal text-[14px] tracking-[-0.014em] ml-1">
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
                    {filteredProducts.map((product) => {
                      const href = product.isDemo
                        ? "/explore"
                        : getProductUrl(product.store_slug, product.slug);

                      return (
                        <Link
                          key={product.id}
                          href={href}
                          className="group rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3.5 transition-transform duration-200 hover:-translate-y-1"
                        >
                          <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={product.thumbnail || "/image1.jpg"}
                              alt={product.name}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                          <div className="px-2 pt-3">
                            <p className="text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                              {product.name}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-2 text-[12px] tracking-[-0.017em] text-[#787574]">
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
                )}
              </section>
            )}

            {/* 5. BRAND SPOTLIGHTS HORIZONTAL RAIL (64px section rhythm) */}
            <section id="featured-stores" className="mt-16 scroll-mt-8 relative">
              <Link
                href="/explore/stores"
                className="inline-flex items-center gap-1.5 mb-6 group"
              >
                <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                  Featured stores
                </h2>
                <ChevronRightIcon
                  className="w-4 h-4 text-black transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>

              <div className="relative">
                <div
                  ref={storeRailRef}
                  className="flex overflow-x-auto gap-3 pb-4 no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0"
                >
                  {storesSource.map((store) => {
                    const href = store.isDemo
                      ? "/explore/stores"
                      : getStoreUrl(store.slug);
                    const nicheName = splitNiche(store.niche).name;

                    return (
                      <Link
                        key={store.id}
                        href={href}
                        className="group w-[260px] sm:w-[285px] shrink-0 snap-start rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3.5 transition-transform duration-200 hover:-translate-y-1"
                      >
                        <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={
                              store.heroImage ||
                              getDepartmentImage(store.niche.toLowerCase())
                            }
                            alt={store.store_name}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>

                        <div className="px-2 pt-3">
                          <p className="text-[14px] font-semibold tracking-[-0.014em] leading-[1.33] text-black truncate">
                            {store.store_name}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] tracking-[-0.017em] text-[#787574]">
                            <span className="inline-flex items-center gap-0.5 text-black">
                              <StarIcon aria-hidden="true" className="w-2.5 h-2.5 shrink-0" />
                              <span>{store.rating ?? "4.9"}</span>
                            </span>
                            <span>•</span>
                            <span className="truncate">{nicheName}</span>
                          </div>

                          {/* Mini Product Thumbnail Strip (48px squares, 12px radius, 2px gap) */}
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

                {/* Floating 32px Carousel Arrow */}
                <button
                  type="button"
                  onClick={scrollStoreRail}
                  aria-label="Scroll featured stores"
                  className="hidden sm:flex w-8 h-8 rounded-full bg-white shadow-[var(--shop-shadow-arrow)] items-center justify-center text-black absolute right-2 top-1/2 -translate-y-1/2 z-10 active:scale-[0.96] transition-transform cursor-pointer"
                >
                  <ChevronRightIcon className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            </section>

            {/* 6. EDITORIAL DEPARTMENT BAND (2-col Hero + 4 Product Image Tiles) */}
            <section className="mt-16 sm:mt-20">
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
                {/* Product Type Hero Image (full-bleed 28px, overlay type top-left, no card chrome) */}
                <Link
                  href={`/explore/${leadDepartment.slug}`}
                  className="lg:col-span-7 relative rounded-[28px] overflow-hidden min-h-[320px] sm:min-h-[420px] bg-black ring-1 ring-inset ring-black/10 group"
                >
                  <Image
                    src={getDepartmentImage(leadDepartment.slug)}
                    alt={leadDeptName}
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-transparent" />
                  <div className="relative z-10 p-6 sm:p-8">
                    <p className="text-[24px] sm:text-[32px] font-medium tracking-[-0.04em] leading-[1.15] text-white">
                      {leadDeptName}
                    </p>
                    <p className="mt-1.5 text-[14px] font-normal tracking-[-0.014em] text-white/90">
                      ★ 4.9 • Independent Nigerian brands
                    </p>
                  </div>
                </Link>

                {/* 4 Product Image Tiles with bottom-left frosted white 12px chips */}
                <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                  {EDITORIAL_TILES.map((tile) => (
                    <Link
                      key={tile.label}
                      href={`/explore/${leadDepartment.slug}`}
                      className="relative aspect-square overflow-hidden bg-[#f2f4f5] rounded-[20px] ring-1 ring-inset ring-black/10 group"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tile.image}
                        alt={tile.label}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-[12px] text-[14px] font-semibold tracking-[-0.014em] leading-none text-black">
                        {tile.label}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {/* 7. 4-COLUMN ELEVATED PRODUCT GRID */}
            <section id="popular" className="mt-16 sm:mt-20 scroll-mt-8">
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 mb-6 group"
              >
                <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                  Popular right now
                </h2>
                <ChevronRightIcon
                  className="w-4 h-4 text-black transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {popularProducts.map((product) => {
                  const href = product.isDemo
                    ? "/explore/stores"
                    : getProductUrl(product.store_slug, product.slug);

                  return (
                    <Link
                      key={product.id}
                      href={href}
                      className="group rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-2 pb-3.5 transition-transform duration-200 hover:-translate-y-1"
                    >
                      <div className="aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={product.thumbnail || "/image1.jpg"}
                          alt={product.name}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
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
                  );
                })}
              </div>
            </section>

            {/* 8. EXPLORE BY CATEGORY TILES */}
            <section className="mt-16 sm:mt-20">
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 mb-6 group"
              >
                <h2 className="text-[20px] font-semibold tracking-[-0.05em] leading-[1.2] text-black">
                  Explore by category
                </h2>
                <ChevronRightIcon
                  className="w-4 h-4 text-black transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {departments.map((dept) => {
                  const name = splitNiche(dept.niche).name;
                  return (
                    <Link
                      key={dept.slug}
                      href={`/explore/${dept.slug}`}
                      className="relative aspect-[4/3] rounded-[28px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10 group"
                    >
                      <Image
                        src={getDepartmentImage(dept.slug)}
                        alt={name}
                        fill
                        sizes="(max-width: 768px) 50vw, 25vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-[12px] text-[14px] font-semibold tracking-[-0.014em] leading-none text-black">
                        {name}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* 9. MINIMAL SELLER CALLOUT BAND */}
            <section className="mt-16 sm:mt-20 mb-16 sm:mb-20">
              <div className="rounded-[28px] bg-white shadow-[var(--shop-shadow-card)] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.04em] leading-[1.2] text-black">
                    Bring your products to SellExplore
                  </h2>
                  <p className="mt-2 text-[16px] font-normal tracking-[-0.031em] leading-[1.33] text-[#787574] max-w-lg">
                    Launch a clean storefront in minutes, accept direct online
                    payments, and get discovered by shoppers nationwide.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Link
                    href="/signup"
                    className="rounded-full bg-[var(--shop-accent)] hover:bg-[var(--shop-accent-hover)] text-white shadow-[var(--shop-shadow-accent)] px-6 py-3 text-[14px] font-medium tracking-[-0.014em] active:scale-[0.96] transition-[transform,background-color]"
                  >
                    Start selling free
                  </Link>
                  <Link
                    href="/signin"
                    className="rounded-full bg-white border border-[#ebebeb] shadow-[var(--shop-shadow-pill)] px-6 py-3 text-[14px] font-medium tracking-[-0.014em] text-black hover:bg-[#f2f4f5] active:scale-[0.96] transition-[transform,background-color]"
                  >
                    Sign in
                  </Link>
                </div>
              </div>
            </section>
      </div>
    </div>
  );
}
