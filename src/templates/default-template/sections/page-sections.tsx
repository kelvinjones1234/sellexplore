"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  MessageCircleIcon,
  MinusIcon,
  PackageOpenIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import { useOptionalCart } from "@/src/context/cart-context";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { getProductUrl } from "@/src/lib/site";
import { buildProductWhatsAppShareUrl } from "@/src/lib/whatsapp";
import { useOptionalCartDrawer } from "@/src/storefront-core/cart-drawer-context";
import type { UIProduct } from "@/src/storefront-core/catalog";
import {
  catalogProductToDetailProduct,
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import {
  OS2EditableText,
  resolveBlockStyleCss,
} from "@/src/storefront-core/os2/editable-primitives";
import { BlockFrame } from "@/src/storefront-core/os2/section-frame";
import { formatNaira, type Product } from "@/src/storefront-core/product";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import { MarketplaceProductCard } from "./product-card";

function resolveGridCols(cols: number): string {
  switch (Math.min(5, Math.max(2, cols))) {
    case 2:
      return "grid-cols-2";
    case 3:
      return "grid-cols-2 md:grid-cols-3";
    case 5:
      return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";
    default:
      return "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";
  }
}

const SAMPLE_DETAIL_PRODUCT: Product = {
  id: "sample-product",
  slug: "sample-linen-shirt",
  name: "Everyday Signature Essential",
  price: 45000,
  discount_price: 38500,
  quantity: 12,
  category: { name: "Essentials" },
  description:
    "Crafted for durable everyday wear with considered proportions and soft natural finish.",
  images: [
    {
      image:
        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=900&q=80",
      is_thumbnail: true,
    },
  ],
  options: [
    { id: "opt-s", name: "Standard", price: 0 },
    { id: "opt-l", name: "Large Edition", price: 2500 },
  ],
};

export function MainAboutSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  storeData,
  routeEntity,
}: OS2SectionRenderProps) {
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const heroImage =
    typeof settings.heroImage === "string" && settings.heroImage.trim()
      ? settings.heroImage.trim()
      : "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&q=80&w=1600";
  const title = resolveDynamicString(settings.title ?? "Our Story", ctx);
  const intro = resolveDynamicString(
    settings.intro ??
      "Welcome to {{ store.name }} — where quality meets everyday living.",
    ctx,
  );
  const showGallery = settings.showGallery !== false;
  const galleryCols =
    typeof settings.galleryColumns === "number" ? settings.galleryColumns : 3;
  const challengeLabel = resolveDynamicString(
    settings.challengeLabel ?? "The Challenge",
    ctx,
  );
  const offerTitle = resolveDynamicString(
    settings.offerTitle ?? "What We Offer",
    ctx,
  );
  const offerDesc = resolveDynamicString(
    settings.offerDesc ??
      "We specialize in delivering great products and experiences at {{ store.name }}.",
    ctx,
  );
  const offerStory = resolveDynamicString(
    settings.offerStory ??
      "Learn more about {{ store.name }} and what makes us different.",
    ctx,
  );

  const masonryColsClass =
    galleryCols === 2
      ? "columns-1 sm:columns-2"
      : galleryCols === 4
        ? "columns-2 md:columns-4"
        : "columns-2 md:columns-3";

  const galleryItems = blockOrder
    .map((id) => ({ id, block: blocks[id] }))
    .filter(
      (entry) =>
        Boolean(entry.block && !entry.block.disabled && entry.block.type === "gallery_image"),
    );

  return (
    <div className="w-full pb-16">
      <div className="w-full px-3 sm:px-6 pt-3 sm:pt-5">
        <div
          className="relative mx-auto min-h-[260px] sm:min-h-[360px] overflow-hidden flex items-center justify-center bg-[#0F0E0D] text-white"
          style={{
            maxWidth: "var(--os2-container-max, 1200px)",
            borderRadius: "var(--brand-radius, 1.25rem)",
          }}
        >
          <img
            src={heroImage}
            alt={title}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/20" />
          <OS2EditableText
            value={title}
            rawValue={typeof settings.title === "string" ? settings.title : title}
            as="h1"
            scope={scope}
            sectionId={sectionId}
            settingKey="title"
            className="relative z-10 text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.04em] px-4 text-center"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />
        </div>
      </div>

      <div
        className="mx-auto px-3 sm:px-6 pt-10 sm:pt-14 space-y-12"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <OS2EditableText
          value={intro}
          rawValue={typeof settings.intro === "string" ? settings.intro : intro}
          as="p"
          scope={scope}
          sectionId={sectionId}
          settingKey="intro"
          multiline
          className="max-w-3xl text-xl sm:text-3xl font-medium tracking-[-0.025em] leading-snug"
          style={{ fontFamily: "var(--font-heading, inherit)" }}
        />

        {showGallery && galleryItems.length > 0 ? (
          <div className={`${masonryColsClass} gap-3 sm:gap-5 space-y-3 sm:space-y-5`}>
            {galleryItems.map(({ id: blockId, block }, idx) => {
              const imgUrl =
                typeof block?.settings.image === "string"
                  ? block.settings.image.trim()
                  : "";
              const caption =
                typeof block?.settings.caption === "string"
                  ? block.settings.caption
                  : "Lookbook";
              return (
                <BlockFrame
                  key={blockId}
                  scope={scope}
                  sectionId={sectionId}
                  blockId={blockId}
                  blockType={block?.type}
                  label={caption}
                  index={idx}
                  totalCount={galleryItems.length}
                  draggableBlock
                  className="break-inside-avoid"
                >
                  <div
                    className="overflow-hidden bg-black/5 outline outline-1 outline-black/10"
                    style={{
                      borderRadius: "var(--brand-radius, 1rem)",
                      ...resolveBlockStyleCss(block?.style),
                    }}
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={caption}
                        loading="lazy"
                        className="w-full h-auto object-cover"
                      />
                    ) : null}
                  </div>
                </BlockFrame>
              );
            })}
          </div>
        ) : null}

        <div className="pt-10 border-t border-black/10 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-12">
          <div className="md:col-span-4 space-y-2">
            <OS2EditableText
              value={challengeLabel}
              rawValue={
                typeof settings.challengeLabel === "string"
                  ? settings.challengeLabel
                  : challengeLabel
              }
              as="p"
              scope={scope}
              sectionId={sectionId}
              settingKey="challengeLabel"
              className="text-xs font-semibold uppercase tracking-[0.16em] opacity-55"
            />
            <OS2EditableText
              value={offerTitle}
              rawValue={
                typeof settings.offerTitle === "string"
                  ? settings.offerTitle
                  : offerTitle
              }
              as="h2"
              scope={scope}
              sectionId={sectionId}
              settingKey="offerTitle"
              className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em]"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            />
          </div>
          <div className="md:col-span-8 space-y-4">
            <OS2EditableText
              value={offerDesc}
              rawValue={
                typeof settings.offerDesc === "string"
                  ? settings.offerDesc
                  : offerDesc
              }
              as="p"
              scope={scope}
              sectionId={sectionId}
              settingKey="offerDesc"
              multiline
              className="text-lg sm:text-2xl font-medium tracking-[-0.02em] leading-relaxed"
            />
            <OS2EditableText
              value={offerStory}
              rawValue={
                typeof settings.offerStory === "string"
                  ? settings.offerStory
                  : offerStory
              }
              as="p"
              scope={scope}
              sectionId={sectionId}
              settingKey="offerStory"
              multiline
              className="text-sm sm:text-base opacity-75 leading-relaxed"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MainCategoriesIndexSection({
  sectionId,
  scope,
  settings,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { onNavigateInEditor } = useOS2Editor();
  const [query, setQuery] = useState(() =>
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("q") ?? ""
      : "",
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const heroImage =
    typeof settings.heroImage === "string" && settings.heroImage.trim()
      ? settings.heroImage.trim()
      : "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600";
  const title =
    typeof settings.title === "string" && settings.title.trim()
      ? settings.title
      : "Browse Categories";
  const subtitle =
    typeof settings.subtitle === "string" && settings.subtitle.trim()
      ? settings.subtitle
      : "Explore every category and find exactly what you're looking for.";
  const showSearchBar = settings.showSearchBar !== false;
  const columns = typeof settings.columns === "number" ? settings.columns : 4;
  const emptyLabel =
    typeof settings.emptyLabel === "string" && settings.emptyLabel.trim()
      ? settings.emptyLabel
      : "No products match your filter.";

  const products = useMemo(
    () =>
      resolveCollectionSource("all", catalog, {
        usePreviewFallback: isPreview || isDesignMode,
      }),
    [catalog, isPreview, isDesignMode],
  );
  const categories = useMemo(
    () => resolveStoreCategories(catalog, isPreview || isDesignMode),
    [catalog, isPreview, isDesignMode],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const catMatch =
        selectedCategory === "all" ||
        p.category === selectedCategory ||
        p.categoryId === selectedCategory;
      if (!catMatch) return false;
      if (!normalizedQuery) return true;
      return `${p.name} ${p.category ?? ""}`.toLowerCase().includes(normalizedQuery);
    });
  }, [products, selectedCategory, normalizedQuery]);

  return (
    <div className="w-full pb-16">
      <div className="w-full px-3 sm:px-6 pt-3 sm:pt-5">
        <div
          className="relative mx-auto min-h-[220px] sm:min-h-[280px] overflow-hidden flex items-center bg-[#0F0E0D] text-white px-5 sm:px-10 py-10"
          style={{
            maxWidth: "var(--os2-container-max, 1200px)",
            borderRadius: "var(--brand-radius, 1.25rem)",
          }}
        >
          <img
            src={heroImage}
            alt={title}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/45 to-black/25" />
          <div className="relative z-10 space-y-2.5 max-w-2xl">
            <nav className="text-xs text-white/75 flex items-center gap-1.5 uppercase tracking-wider font-semibold">
              <Link
                href={resolveHref("/")}
                onClick={(e) => {
                  if (isDesignMode) {
                    e.preventDefault();
                    onNavigateInEditor?.("/");
                  }
                }}
                className="hover:text-white transition-opacity"
              >
                Home
              </Link>
              <span>/</span>
              <span className="text-white">Categories</span>
            </nav>
            <OS2EditableText
              value={title}
              rawValue={title}
              as="h1"
              scope={scope}
              sectionId={sectionId}
              settingKey="title"
              className="text-3xl sm:text-5xl font-semibold tracking-[-0.04em]"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            />
            <OS2EditableText
              value={subtitle}
              rawValue={subtitle}
              as="p"
              scope={scope}
              sectionId={sectionId}
              settingKey="subtitle"
              multiline
              className="text-sm sm:text-base text-white/85 leading-relaxed"
            />
          </div>
        </div>
      </div>

      {showSearchBar ? (
        <div
          className="mx-auto px-3 sm:px-6 pt-5"
          style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
        >
          <div
            className="flex flex-col md:flex-row md:items-center gap-3 p-3 bg-white border border-black/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.04)] text-[#0F0E0D]"
            style={{ borderRadius: "var(--brand-radius, 1rem)" }}
          >
            <div className="relative flex-1 min-w-0">
              <SearchIcon
                className="w-4 h-4 text-black/45 absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products…"
                aria-label="Search products"
                className="w-full h-10 pl-9 pr-9 rounded-full bg-black/[0.04] text-base sm:text-sm outline-none focus:ring-2 focus:ring-black/15"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center hover:bg-black/10"
                >
                  <XIcon className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`h-8 px-3.5 rounded-full text-xs font-medium shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                  selectedCategory === "all"
                    ? "text-white"
                    : "bg-black/[0.05] hover:bg-black/10"
                }`}
                style={
                  selectedCategory === "all"
                    ? { backgroundColor: "var(--brand-primary, #bc5633)" }
                    : undefined
                }
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`h-8 px-3.5 rounded-full text-xs font-medium shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                    selectedCategory === cat.name
                      ? "text-white"
                      : "bg-black/[0.05] hover:bg-black/10"
                  }`}
                  style={
                    selectedCategory === cat.name
                      ? { backgroundColor: "var(--brand-primary, #bc5633)" }
                      : undefined
                  }
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div
        className="mx-auto px-3 sm:px-6 pt-6 space-y-5"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            className="text-lg sm:text-xl font-semibold tracking-[-0.02em]"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          >
            {selectedCategory === "all" ? "All Products" : selectedCategory}
          </h2>
          <span className="text-xs font-medium opacity-60 tabular-nums">
            Showing {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "result" : "results"}
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.08] py-16 text-center space-y-3">
            <PackageOpenIcon className="w-10 h-10 mx-auto opacity-30" strokeWidth={1.5} />
            <p className="text-sm opacity-70">{emptyLabel}</p>
            {(query || selectedCategory !== "all") ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("all");
                }}
                className="h-9 px-4 rounded-full text-xs font-semibold text-white active:scale-[0.96] transition-[opacity,transform] duration-150"
                style={{ backgroundColor: "var(--brand-primary, #bc5633)" }}
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          <div className={`grid ${resolveGridCols(columns)} gap-2.5 sm:gap-4`}>
            {filteredProducts.map((product) => (
              <MarketplaceProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MainCategorySection({
  settings,
  catalog,
  storeSlug,
  routeEntity,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { onNavigateInEditor } = useOS2Editor();
  const fallbackCategory = resolveStoreCategories(
    catalog,
    isPreview || isDesignMode,
  )[0];

  const categoryName =
    routeEntity.kind === "category"
      ? routeEntity.category.name
      : fallbackCategory?.name || "Featured Category";
  const categoryDesc =
    routeEntity.kind === "category"
      ? routeEntity.category.description
      : "Curated selection crafted around quality and everyday function.";
  const categoryImg =
    routeEntity.kind === "category"
      ? routeEntity.category.image
      : fallbackCategory?.image;

  const bannerImg =
    categoryImg ||
    (typeof settings.fallbackImage === "string" && settings.fallbackImage.trim()
      ? settings.fallbackImage.trim()
      : "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=1200&q=80");

  const products: UIProduct[] =
    routeEntity.kind === "category"
      ? routeEntity.products
      : resolveCollectionSource("all", catalog, {
          limit: 8,
          usePreviewFallback: isPreview || isDesignMode,
        });

  const showBreadcrumb = settings.showBreadcrumb !== false;
  const showItemCount = settings.showItemCount !== false;
  const showDescription = settings.showDescription !== false;
  const columns = typeof settings.columns === "number" ? settings.columns : 4;

  return (
    <div className="w-full pb-16">
      <div className="w-full px-3 sm:px-6 pt-3 sm:pt-5">
        <div
          className="relative mx-auto min-h-[200px] sm:min-h-[260px] overflow-hidden flex items-center bg-[#0F0E0D] text-white px-5 sm:px-10 py-10"
          style={{
            maxWidth: "var(--os2-container-max, 1200px)",
            borderRadius: "var(--brand-radius, 1.25rem)",
          }}
        >
          <img
            src={bannerImg}
            alt={categoryName}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/25" />
          <div className="relative z-10 space-y-2 max-w-2xl">
            {showBreadcrumb ? (
              <nav className="text-xs text-white/80 flex items-center gap-1.5">
                <Link
                  href={resolveHref("/")}
                  onClick={(e) => {
                    if (isDesignMode) {
                      e.preventDefault();
                      onNavigateInEditor?.("/");
                    }
                  }}
                  className="hover:text-white"
                >
                  Home
                </Link>
                <span>›</span>
                <Link
                  href={resolveHref("/categories")}
                  onClick={(e) => {
                    if (isDesignMode) {
                      e.preventDefault();
                      onNavigateInEditor?.("/categories");
                    }
                  }}
                  className="hover:text-white"
                >
                  Categories
                </Link>
                <span>›</span>
                <span className="font-semibold text-white">{categoryName}</span>
              </nav>
            ) : null}

            <h1
              className="text-2xl sm:text-4xl font-semibold tracking-[-0.03em]"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            >
              {categoryName}
            </h1>
            {showDescription && categoryDesc ? (
              <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                {categoryDesc}
              </p>
            ) : null}
            {showItemCount ? (
              <p className="text-xs font-medium text-white/75 tabular-nums">
                {products.length} {products.length === 1 ? "item" : "items"}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div
        className="mx-auto px-3 sm:px-6 pt-7"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {products.length === 0 ? (
          <div className="rounded-2xl border border-black/[0.08] py-16 text-center space-y-3">
            <PackageOpenIcon className="w-10 h-10 mx-auto opacity-30" strokeWidth={1.5} />
            <p className="text-sm opacity-65">No products in this category yet.</p>
          </div>
        ) : (
          <div className={`grid ${resolveGridCols(columns)} gap-2.5 sm:gap-4`}>
            {products.map((product) => (
              <MarketplaceProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MainProductSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  routeEntity,
  catalog,
  storeData,
  storeSlug,
  isDesignMode,
}: OS2SectionRenderProps) {
  const cart = useOptionalCart();
  const cartDrawer = useOptionalCartDrawer();
  const firstCatalogProduct = catalog?.products?.[0];

  const product: Product = useMemo(() => {
    if (routeEntity.kind === "product") return routeEntity.product;
    if (firstCatalogProduct) {
      return catalogProductToDetailProduct(firstCatalogProduct);
    }
    return SAMPLE_DETAIL_PRODUCT;
  }, [routeEntity, firstCatalogProduct]);

  const recommended =
    routeEntity.kind === "product" ? routeEntity.recommended : [];

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedOptionName, setSelectedOptionName] = useState(
    product.options[0]?.name ?? "",
  );
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);

  const safeImgIndex =
    selectedImageIdx < product.images.length ? selectedImageIdx : 0;
  const activeImage = product.images[safeImgIndex]?.image ?? "";

  const effectiveSelectedOption = product.options.some(
    (opt) => opt.name === selectedOptionName,
  )
    ? selectedOptionName
    : (product.options[0]?.name ?? "");
  const activeOption = product.options.find(
    (opt) => opt.name === effectiveSelectedOption,
  );
  const optionSurcharge = activeOption?.price ?? 0;
  const baseEffective =
    (product.discount_price ?? product.price) + optionSurcharge;
  const originalWithOption = product.price + optionSurcharge;
  const hasDiscount =
    product.discount_price !== null && product.discount_price < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((originalWithOption - baseEffective) / originalWithOption) * 100)
    : null;

  const aspectClass =
    settings.galleryAspect === "portrait" ? "aspect-[4/5]" : "aspect-square";
  const showStockBadge = settings.showStockBadge !== false;
  const showCategoryBadge = settings.showCategoryBadge !== false;
  const showDescription = settings.showDescription !== false;
  const showShareActions = settings.showShareActions !== false;
  const showRecommended = settings.showRecommended !== false;
  const recommendedHeading =
    typeof settings.recommendedHeading === "string" &&
    settings.recommendedHeading.trim()
      ? settings.recommendedHeading
      : "Recommended Items";
  const recommendedCols =
    typeof settings.recommendedColumns === "number"
      ? settings.recommendedColumns
      : 4;
  const ctaLabel =
    typeof settings.ctaLabel === "string" && settings.ctaLabel.trim()
      ? settings.ctaLabel
      : "Add to Cart";

  const canonicalUrl = product.slug
    ? getProductUrl(storeSlug, product.slug)
    : null;
  const whatsappHref = canonicalUrl
    ? buildProductWhatsAppShareUrl({
        productName: product.name,
        storeName: storeData.store_name || storeSlug,
        productUrl: canonicalUrl,
        priceFormatted: formatNaira(baseEffective),
      })
    : null;

  const handleAdd = () => {
    if (isDesignMode || !cart) return;
    cart.addToCart({
      id: product.id,
      name: product.name,
      price: product.price + optionSurcharge,
      discount_price:
        product.discount_price !== null
          ? product.discount_price + optionSurcharge
          : null,
      quantity: qty,
      selectedOption: effectiveSelectedOption || "default",
      image: activeImage,
    });
    cartDrawer?.openCart();
  };

  const handleCopyLink = async () => {
    const shareTarget =
      canonicalUrl || (typeof window !== "undefined" ? window.location.href : "");
    if (!shareTarget) return;
    try {
      await navigator.clipboard.writeText(shareTarget);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const activeBlockOrder =
    blockOrder.length > 0
      ? blockOrder
      : ["title", "price", "badges", "variants", "buy_buttons", "description", "share"];

  return (
    <section className="w-full px-3 sm:px-6 py-7 sm:py-12 pb-24 lg:pb-14">
      <div
        className="mx-auto space-y-12"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10 items-start">
          {/* Gallery */}
          <div className="space-y-3">
            <div
              className={`relative ${aspectClass} w-full bg-black/5 overflow-hidden outline outline-1 outline-black/10`}
              style={{ borderRadius: "var(--brand-radius, 1.25rem)" }}
            >
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : null}

              {product.images.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setSelectedImageIdx((idx) =>
                        idx === 0 ? product.images.length - 1 : idx - 1,
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#0F0E0D] shadow-md flex items-center justify-center hover:bg-white cursor-pointer"
                  >
                    <ChevronLeftIcon className="w-4 h-4" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setSelectedImageIdx((idx) =>
                        idx === product.images.length - 1 ? 0 : idx + 1,
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#0F0E0D] shadow-md flex items-center justify-center hover:bg-white cursor-pointer"
                  >
                    <ChevronRightIcon className="w-4 h-4" strokeWidth={1.8} />
                  </button>
                </>
              ) : null}
            </div>

            {product.images.length > 1 ? (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={`${img.image}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`w-16 h-16 shrink-0 overflow-hidden bg-black/5 outline transition-opacity cursor-pointer ${
                      idx === safeImgIndex
                        ? "outline-2 outline-black/70 opacity-100"
                        : "outline-1 outline-black/10 opacity-65 hover:opacity-100"
                    }`}
                    style={{
                      borderRadius: "calc(var(--brand-radius, 1rem) * 0.65)",
                    }}
                  >
                    <img
                      src={img.image}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Info Column */}
          <div className="space-y-4 sm:space-y-5">
            {activeBlockOrder.map((blockId, idx) => {
              const block = blocks[blockId];
              const type = block?.type ?? blockId;
              if (block?.disabled) return null;

              if (type === "title") {
                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    blockType={type}
                    label="Title"
                    index={idx}
                    totalCount={activeBlockOrder.length}
                    draggableBlock
                  >
                    <h1
                      className="text-2xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight"
                      style={{
                        fontFamily: "var(--font-heading, inherit)",
                        ...resolveBlockStyleCss(block?.style),
                      }}
                    >
                      {product.name}
                    </h1>
                  </BlockFrame>
                );
              }

              if (type === "price") {
                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    blockType={type}
                    label="Price"
                    index={idx}
                    totalCount={activeBlockOrder.length}
                    draggableBlock
                  >
                    <div className="flex items-center gap-3 tabular-nums">
                      <span
                        className="text-2xl font-semibold"
                        style={{ color: "var(--brand-primary, #bc5633)" }}
                      >
                        {formatNaira(baseEffective)}
                      </span>
                      {hasDiscount ? (
                        <>
                          <span className="text-sm opacity-45 line-through">
                            {formatNaira(originalWithOption)}
                          </span>
                          {discountPercent ? (
                            <span
                              className="px-2 py-0.5 rounded-full text-white text-[10px] font-semibold uppercase tracking-wide"
                              style={{ backgroundColor: "var(--brand-primary, #bc5633)" }}
                            >
                              {discountPercent}% OFF
                            </span>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </BlockFrame>
                );
              }

              if (type === "badges") {
                if (!showStockBadge && !showCategoryBadge) return null;
                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    label="Badges"
                  >
                    <div className="flex flex-wrap gap-2">
                      {showStockBadge ? (
                        <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#166534] text-[11px] font-semibold tabular-nums">
                          {product.quantity ?? 0} in stock
                        </span>
                      ) : null}
                      {showCategoryBadge && product.category?.name ? (
                        <span className="px-3 py-1 rounded-full bg-black/[0.06] text-[11px] font-semibold">
                          {product.category.name}
                        </span>
                      ) : null}
                    </div>
                  </BlockFrame>
                );
              }

              if (type === "variants") {
                if (!product.options.length) return null;
                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    label="Variants"
                  >
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] opacity-60">
                        Options
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {product.options.map((opt) => {
                          const active = opt.name === effectiveSelectedOption;
                          return (
                            <button
                              key={opt.id || opt.name}
                              type="button"
                              onClick={() => setSelectedOptionName(opt.name)}
                              className={`h-9 px-3.5 rounded-full text-xs font-medium border active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer ${
                                active
                                  ? "text-white border-transparent"
                                  : "border-black/15 hover:border-black/35"
                              }`}
                              style={
                                active
                                  ? { backgroundColor: "var(--brand-primary, #bc5633)" }
                                  : undefined
                              }
                            >
                              {opt.name}
                              {opt.price > 0 ? ` (+${formatNaira(opt.price)})` : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </BlockFrame>
                );
              }

              if (type === "buy_buttons") {
                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    blockType={type}
                    label="Buy Buttons"
                    index={idx}
                    totalCount={activeBlockOrder.length}
                    draggableBlock
                  >
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <div className="inline-flex items-center border border-black/15 rounded-full h-11 px-1.5">
                        <button
                          type="button"
                          onClick={() => setQty((q) => Math.max(1, q - 1))}
                          aria-label="Decrease quantity"
                          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
                        >
                          <MinusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty((q) => q + 1)}
                          aria-label="Increase quantity"
                          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
                        >
                          <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleAdd}
                        className="flex-1 min-w-[180px] h-11 px-6 rounded-full text-sm font-semibold text-white active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 cursor-pointer"
                        style={{
                          backgroundColor: "var(--brand-primary, #bc5633)",
                          ...resolveBlockStyleCss(block?.style),
                        }}
                      >
                        {ctaLabel}
                      </button>
                    </div>
                  </BlockFrame>
                );
              }

              if (type === "description") {
                if (!showDescription || !product.description) return null;
                const headingText =
                  typeof block?.settings.heading === "string" &&
                  block.settings.heading.trim()
                    ? block.settings.heading
                    : "Description";
                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    label="Description"
                  >
                    <div className="space-y-1.5 pt-2 border-t border-black/10">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] opacity-60">
                        {headingText}
                      </p>
                      <p className="text-sm opacity-80 leading-relaxed whitespace-pre-line">
                        {product.description}
                      </p>
                    </div>
                  </BlockFrame>
                );
              }

              if (type === "share") {
                if (!showShareActions) return null;
                return (
                  <BlockFrame
                    key={blockId}
                    scope={scope}
                    sectionId={sectionId}
                    blockId={blockId}
                    label="Share"
                  >
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-black/15 text-xs font-medium hover:bg-black/5 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <CheckIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Copied link</span>
                          </>
                        ) : (
                          <>
                            <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                            <span>Copy link</span>
                          </>
                        )}
                      </button>
                      {whatsappHref ? (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-black/15 text-xs font-medium hover:bg-black/5 active:scale-[0.96] transition-[background-color,transform] duration-150"
                        >
                          <MessageCircleIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                          <span>Share on WhatsApp</span>
                        </a>
                      ) : null}
                    </div>
                  </BlockFrame>
                );
              }

              return null;
            })}
          </div>
        </div>

        {showRecommended && recommended.length > 0 ? (
          <div className="pt-8 border-t border-black/10 space-y-5">
            <h2
              className="text-lg sm:text-xl font-semibold tracking-[-0.02em]"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            >
              {recommendedHeading}
            </h2>
            <div className={`grid ${resolveGridCols(recommendedCols)} gap-2.5 sm:gap-4`}>
              {recommended.map((item) => (
                <MarketplaceProductCard
                  key={item.id}
                  product={item}
                  storeSlug={storeSlug}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {!isDesignMode ? (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-black/10 bg-white/95 backdrop-blur-md px-3 py-3 text-[#0F0E0D]">
          <button
            type="button"
            onClick={handleAdd}
            className="w-full h-11 rounded-full text-sm font-semibold text-white active:scale-[0.96] transition-[opacity,transform] duration-150"
            style={{ backgroundColor: "var(--brand-primary, #bc5633)" }}
          >
            {ctaLabel} · {formatNaira(baseEffective)}
          </button>
        </div>
      ) : null}
    </section>
  );
}
