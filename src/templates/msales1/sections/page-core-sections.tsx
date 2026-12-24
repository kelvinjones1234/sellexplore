"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  MessageCircleIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  resolveCheckoutUnitPrice,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import { mapProduct, type UIProduct } from "@/src/storefront-core/catalog";
import {
  catalogProductToDetailProduct,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasText,
  OS2InlineSettingText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import {
  sanitizeBuilderUrl,
  useOS2Editor,
} from "@/src/storefront-core/os2/editor-context";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import { formatNaira, type Product } from "@/src/storefront-core/product";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import { openMSales1Compare } from "./compare-events";
import { MSales1ProductCard } from "./product-card";
import {
  HERO_STUDIO_STAGE_STYLE,
  pickMSales1FallbackImage,
  readMSales1PaddingY,
  readMSales1StudioTileStyle,
} from "./studio-styles";

const SAMPLE_MSALES1_PRODUCT: Product = {
  id: "sample-msales1-product",
  slug: "signature-studio-edition",
  name: "Signature Studio Edition",
  price: 125000,
  discount_price: 109000,
  quantity: 12,
  category: { name: "Featured" },
  description:
    "Engineered for daily reliability with refined materials, crisp finish, and straightforward setup right out of the box.",
  images: [
    { image: "/image1.jpg", is_thumbnail: true },
    { image: "/image3.jpg", is_thumbnail: false },
    { image: "/image4.jpg", is_thumbnail: false },
  ],
  options: [
    { id: "opt-std", name: "Standard Edition", price: 0 },
    { id: "opt-pro", name: "Complete Bundle", price: 145000 },
  ],
};

function detailProductToUIProduct(p: Product): UIProduct {
  const thumb =
    p.images?.find((img) => img.is_thumbnail)?.image ??
    p.images?.[0]?.image ??
    null;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: p.price,
    discount_price: p.discount_price,
    image: thumb,
    category: p.category?.name ?? null,
    categoryId: "",
    quantity: p.quantity,
    available: p.quantity > 0,
    incoming: "all",
    options: p.options ?? [],
  };
}

/* ============================================================================
   MAIN ABOUT SECTION
   ============================================================================ */

export function MainAboutSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  storeData,
  storeSlug,
  routeEntity,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const str = (key: string, fallback = "") =>
    resolveDynamicString(
      typeof settings[key] === "string" ? (settings[key] as string) : fallback,
      ctx,
    );

  const showHero = settings.showHero !== false;
  const showStory = settings.showStory !== false;
  const showValues = settings.showValues !== false;
  const showMilestones = settings.showMilestones !== false;
  const showCtaBand = settings.showCtaBand !== false;

  const heroImage =
    typeof settings.heroImage === "string" && settings.heroImage.trim()
      ? settings.heroImage.trim()
      : "/image4.jpg";
  const storyImage =
    typeof settings.storyImage === "string" && settings.storyImage.trim()
      ? settings.storyImage.trim()
      : "/images/lpimg2.webp";

  const activeBlocks = blockOrder
    .map((id) => ({ id, block: blocks[id] }))
    .filter((entry) => entry.block && !entry.block.disabled);

  const stats = activeBlocks.filter((e) => e.block.type === "stat");
  const values = activeBlocks.filter((e) => e.block.type === "value");
  const milestones = activeBlocks.filter((e) => e.block.type === "milestone");

  const bandPy = readMSales1PaddingY(settings.paddingY, "py-16 @md:py-24");

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (isDesignMode) {
      e.preventDefault();
      if (!linksDisabled && !href.startsWith("#")) onNavigateInEditor?.(href);
    }
  };

  const heroPrimaryHref = sanitizeBuilderUrl(str("heroPrimaryHref", "#our-story")) || "#our-story";
  const heroSecondaryHref = sanitizeBuilderUrl(str("heroSecondaryHref", "/categories")) || "/categories";
  const storyCtaHref = sanitizeBuilderUrl(str("storyCtaHref", "/categories")) || "/categories";
  const closingCtaHref = sanitizeBuilderUrl(str("ctaHref", "/categories")) || "/categories";

  return (
    <div className="w-full bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#000000)]">
      {showHero ? (
        <section
          className="relative overflow-hidden px-6 py-20 @sm:py-28 text-center text-white"
          style={HERO_STUDIO_STAGE_STYLE}
        >
          <div className="absolute inset-0">
            <OS2EditableImage
              scope={scope}
              sectionId={sectionId}
              settingKey="heroImage"
              label="About Hero Image"
              defaultUrl="/image4.jpg"
              src={heroImage}
              alt={str("heroHeading", "About")}
              className="block h-full w-full"
              imgClassName="h-full w-full object-cover opacity-35"
            />
          </div>
          <div className="relative z-10 mx-auto max-w-[900px]">
            <p className="text-[12px] @sm:text-[13px] font-medium uppercase tracking-[0.18em] text-[#EDEDED]">
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="heroEyebrow"
                value={str("heroEyebrow", `About ${storeData.store_name || "Us"}`)}
                fallback={`About ${storeData.store_name || "Us"}`}
                label="Hero Eyebrow"
              />
            </p>
            <h1 className="mt-4 text-[34px] @sm:text-[48px] @md:text-[54px] font-semibold leading-[1.14] tracking-[-0.03em] text-balance">
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="heroHeading"
                value={str("heroHeading", "We curate products built for everyday clarity.")}
                fallback="We curate products built for everyday clarity."
                singleLine={false}
                label="Hero Heading"
              />
            </h1>
            <p className="mx-auto mt-5 max-w-[620px] text-[15px] @sm:text-[16px] leading-[1.7] text-[#EDEDED]">
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="heroBody"
                value={str("heroBody")}
                fallback="Every piece in our catalog is selected for dependable performance, clean aesthetics, and lasting value."
                singleLine={false}
                label="Hero Description"
              />
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href={heroPrimaryHref}
                draggable={isEditMode ? false : undefined}
                onClick={(e) => handleLink(e, heroPrimaryHref)}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-full px-7 py-2.5 text-[13px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96]"
                style={{
                  backgroundColor: "var(--brand-primary, #0070D5)",
                  color: "var(--brand-on-primary, #FFFFFF)",
                }}
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="heroPrimaryLabel"
                  value={str("heroPrimaryLabel", "Our Story")}
                  fallback="Our Story"
                  label="Hero Primary Button"
                />
                <span aria-hidden="true">&rsaquo;</span>
              </a>
              <Link
                href={resolveHref(heroSecondaryHref)}
                draggable={isEditMode ? false : undefined}
                onClick={(e) => handleLink(e, heroSecondaryHref)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-white/75 px-7 py-2.5 text-[13px] font-medium text-white transition-[background-color,border-color,transform] duration-150 hover:border-white hover:bg-white/15 active:scale-[0.96]"
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="heroSecondaryLabel"
                  value={str("heroSecondaryLabel", "Explore Products")}
                  fallback="Explore Products"
                  label="Hero Secondary Button"
                />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {showStory ? (
        <section
          id="our-story"
          className={`scroll-mt-16 bg-[var(--brand-surface,#FFFFFF)] px-6 ${bandPy}`}
        >
          <div
            className="mx-auto grid grid-cols-1 items-center gap-10 @lg:grid-cols-2 @lg:gap-12"
            style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
          >
            <div>
              <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[var(--brand-primary,#0070D5)]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="storyEyebrow"
                  value={str("storyEyebrow", "Our Story")}
                  fallback="Our Story"
                  label="Story Eyebrow"
                />
              </p>
              <h2 className="mt-3 text-[30px] @sm:text-[38px] font-semibold leading-[1.2] tracking-[-0.02em]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="storyHeading"
                  value={str("storyHeading", "Built With Purpose")}
                  fallback="Built With Purpose"
                  label="Story Heading"
                />
              </h2>
              <div className="mt-5 space-y-4 text-[15px] leading-[1.75] text-[var(--brand-text-secondary,#595959)]">
                <p>
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    settingKey="storyBody1"
                    value={str("storyBody1")}
                    fallback="Our store began with a simple standard: offer thoughtfully made goods without unnecessary clutter."
                    singleLine={false}
                    label="Story Paragraph 1"
                  />
                </p>
                {str("storyBody2") ? (
                  <p>
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="storyBody2"
                      value={str("storyBody2")}
                      fallback=""
                      singleLine={false}
                      label="Story Paragraph 2"
                    />
                  </p>
                ) : null}
              </div>
              <Link
                href={resolveHref(storyCtaHref)}
                draggable={isEditMode ? false : undefined}
                onClick={(e) => handleLink(e, storyCtaHref)}
                className="mt-7 inline-flex items-center gap-1 text-[14px] font-medium text-[var(--brand-primary,#0070D5)] hover:opacity-80 transition-opacity duration-150"
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="storyCtaLabel"
                  value={str("storyCtaLabel", "Browse Collection")}
                  fallback="Browse Collection"
                  label="Story Link Label"
                />
                <span aria-hidden="true">&rsaquo;</span>
              </Link>
            </div>

            <div className="space-y-4">
              {stats.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {stats.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[4px] border border-[var(--brand-border,#EDEDED)] bg-[#F5F6F7] p-5 @sm:p-6"
                    >
                      <p className="text-[26px] @sm:text-[34px] font-semibold tracking-[-0.02em] text-[var(--brand-text,#000000)] tabular-nums">
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          blockId={entry.id}
                          settingKey="value"
                          value={
                            typeof entry.block.settings.value === "string"
                              ? entry.block.settings.value
                              : ""
                          }
                          fallback="100%"
                          label="Stat Value"
                        />
                      </p>
                      <p className="mt-1 text-[12px] @sm:text-[13px] text-[var(--brand-text-secondary,#595959)]">
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          blockId={entry.id}
                          settingKey="label"
                          value={
                            typeof entry.block.settings.label === "string"
                              ? entry.block.settings.label
                              : ""
                          }
                          fallback="Quality checked"
                          label="Stat Label"
                        />
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="aspect-[16/9] w-full overflow-hidden rounded-[4px] outline outline-1 outline-black/10">
                <OS2EditableImage
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="storyImage"
                  label="Story Visual"
                  defaultUrl="/images/lpimg2.webp"
                  src={storyImage}
                  alt={str("storyHeading", "Our story")}
                  className="block h-full w-full"
                  imgClassName="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {showValues && values.length > 0 ? (
        <section className={`bg-[#EDEDED] px-6 ${bandPy}`}>
          <div
            className="mx-auto"
            style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
          >
            <div className="mx-auto max-w-[660px] text-center">
              <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[var(--brand-primary,#0070D5)]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="valuesEyebrow"
                  value={str("valuesEyebrow", "What Drives Us")}
                  fallback="What Drives Us"
                  label="Values Eyebrow"
                />
              </p>
              <h2 className="mt-3 text-[30px] @sm:text-[38px] font-semibold leading-[1.2] tracking-[-0.02em]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="valuesHeading"
                  value={str("valuesHeading", "Our Values")}
                  fallback="Our Values"
                  label="Values Heading"
                />
              </h2>
              {str("valuesSubtitle") ? (
                <p className="mt-3.5 text-[15px] leading-[1.7] text-[var(--brand-text-secondary,#595959)]">
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    settingKey="valuesSubtitle"
                    value={str("valuesSubtitle")}
                    fallback=""
                    singleLine={false}
                    label="Values Subtitle"
                  />
                </p>
              ) : null}
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 @md:grid-cols-3">
              {values.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-[4px] border border-black/5 bg-[var(--brand-surface,#FFFFFF)] p-7"
                >
                  <div
                    className="mb-5 flex h-11 w-11 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: "#EBF4FD",
                      color: "var(--brand-primary, #0070D5)",
                    }}
                  >
                    <SparklesIcon className="h-5 w-5" />
                  </div>
                  <h3 className="text-[19px] font-semibold tracking-[-0.02em]">
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={entry.id}
                      settingKey="title"
                      value={
                        typeof entry.block.settings.title === "string"
                          ? entry.block.settings.title
                          : ""
                      }
                      fallback="Quality First"
                      label="Value Title"
                    />
                  </h3>
                  <p className="mt-2.5 text-[14px] leading-[1.68] text-[var(--brand-text-secondary,#595959)]">
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={entry.id}
                      settingKey="description"
                      value={
                        typeof entry.block.settings.description === "string"
                          ? entry.block.settings.description
                          : ""
                      }
                      fallback=""
                      singleLine={false}
                      label="Value Description"
                    />
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {showMilestones && milestones.length > 0 ? (
        <section className={`bg-[var(--brand-surface,#FFFFFF)] px-6 ${bandPy}`}>
          <div
            className="mx-auto"
            style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
          >
            <div className="mx-auto max-w-[660px] text-center">
              <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[var(--brand-primary,#0070D5)]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="milestonesEyebrow"
                  value={str("milestonesEyebrow", "Our Journey")}
                  fallback="Our Journey"
                  label="Milestones Eyebrow"
                />
              </p>
              <h2 className="mt-3 text-[30px] @sm:text-[38px] font-semibold leading-[1.2] tracking-[-0.02em]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="milestonesHeading"
                  value={str("milestonesHeading", "Milestones")}
                  fallback="Milestones"
                  label="Milestones Heading"
                />
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 @sm:grid-cols-2 @lg:grid-cols-4">
              {milestones.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-[4px] border border-[var(--brand-border,#EDEDED)] bg-[#F5F6F7] p-6"
                >
                  <p className="text-[13px] font-semibold text-[var(--brand-primary,#0070D5)] tabular-nums">
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={entry.id}
                      settingKey="year"
                      value={
                        typeof entry.block.settings.year === "string"
                          ? entry.block.settings.year
                          : ""
                      }
                      fallback="01"
                      label="Milestone Year"
                    />
                  </p>
                  <h3 className="mt-2 text-[19px] font-semibold tracking-[-0.02em]">
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={entry.id}
                      settingKey="title"
                      value={
                        typeof entry.block.settings.title === "string"
                          ? entry.block.settings.title
                          : ""
                      }
                      fallback="Milestone"
                      label="Milestone Title"
                    />
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-[1.65] text-[var(--brand-text-secondary,#595959)]">
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      blockId={entry.id}
                      settingKey="description"
                      value={
                        typeof entry.block.settings.description === "string"
                          ? entry.block.settings.description
                          : ""
                      }
                      fallback=""
                      singleLine={false}
                      label="Milestone Description"
                    />
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {showCtaBand ? (
        <section className="bg-[#272727] px-6 py-16 @sm:py-20 text-center text-white">
          <div className="mx-auto max-w-[720px]">
            <h2 className="text-[28px] @sm:text-[38px] font-semibold leading-[1.2] tracking-[-0.02em]">
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="ctaHeading"
                value={str("ctaHeading")}
                fallback="Explore our catalog"
                label="Closing CTA Heading"
              />
            </h2>
            {str("ctaBody") ? (
              <p className="mt-4 text-[15px] leading-[1.7] text-[#B5B8BC]">
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="ctaBody"
                  value={str("ctaBody")}
                  fallback=""
                  singleLine={false}
                  label="Closing CTA Body"
                />
              </p>
            ) : null}
            <Link
              href={resolveHref(closingCtaHref)}
              draggable={isEditMode ? false : undefined}
              onClick={(e) => handleLink(e, closingCtaHref)}
              className="mt-7 inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-7 py-2.5 text-[14px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96]"
              style={{
                backgroundColor: "var(--brand-primary, #0070D5)",
                color: "var(--brand-on-primary, #FFFFFF)",
              }}
            >
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="ctaLabel"
                value={str("ctaLabel", "View Products")}
                fallback="View Products"
                label="Closing CTA Button"
              />
              <span aria-hidden="true">&rsaquo;</span>
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ============================================================================
   MAIN CATEGORIES INDEX (CATALOG BROWSER)
   ============================================================================ */

export function MainCategoriesIndexSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  catalog,
  storeSlug,
  routeEntity,
  isPreview,
}: OS2SectionRenderProps) {
  const { isDesignMode, linksDisabled = true } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"default" | "price-asc" | "price-desc" | "name">("default");
  const [currentPage, setCurrentPage] = useState(1);

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const readSetting = (key: string, fallback: string) =>
    typeof settings[key] === "string" && (settings[key] as string).trim()
      ? (settings[key] as string).trim()
      : fallback;

  const heading = resolveDynamicString(
    typeof settings.heading === "string" ? settings.heading : "All Products",
    ctx,
  );
  const subtitle = resolveDynamicString(
    typeof settings.subtitle === "string"
      ? settings.subtitle
      : "Explore the full {{ store.name }} catalog",
    ctx,
  );
  const showSearch = settings.showSearch !== false;
  const searchPlaceholder = readSetting("searchPlaceholder", "Search catalog...");
  const showCategoryPills = settings.showCategoryPills !== false;
  const allCategoryLabel = readSetting("allCategoryLabel", "All");
  const showSort = settings.showSort !== false;
  const sortDefaultLabel = readSetting("sortDefaultLabel", "Featured order");
  const sortPriceAscLabel = readSetting("sortPriceAscLabel", "Price: Low to High");
  const sortPriceDescLabel = readSetting("sortPriceDescLabel", "Price: High to Low");
  const sortNameLabel = readSetting("sortNameLabel", "Name: A to Z");
  const showCompareButton = settings.showCompareButton !== false;
  const compareButtonLabel = readSetting("compareButtonLabel", "Compare");
  const primaryActionLabel = readSetting("primaryActionLabel", "Buy Now");
  const secondaryActionLabel = readSetting("secondaryActionLabel", "Learn More");
  const soldOutLabel = readSetting("soldOutLabel", "Sold Out");
  const selectOptionsLabel = readSetting("selectOptionsLabel", "Select Options");
  const outOfStockBadge = readSetting("outOfStockBadge", "Out of stock");
  const saleBadge = readSetting("saleBadge", "Sale");
  const emptyHeading = readSetting("emptyHeading", "No products found");
  const emptyBody = readSetting(
    "emptyBody",
    "Try clearing your search or selecting another category.",
  );
  const resetFiltersLabel = readSetting("resetFiltersLabel", "Reset filters");
  const prevLabel = readSetting("prevLabel", "Prev");
  const nextLabel = readSetting("nextLabel", "Next");
  const cols =
    settings.columns === "2"
      ? "@md:grid-cols-2"
      : settings.columns === "4"
        ? "@md:grid-cols-2 @lg:grid-cols-4"
        : "@md:grid-cols-2 @lg:grid-cols-3";

  const categories = useMemo(
    () => resolveStoreCategories(catalog, isPreview || isDesignMode),
    [catalog, isPreview, isDesignMode],
  );

  const allProducts = useMemo(() => {
    const raw = catalog?.products ?? [];
    if (raw.length > 0) return raw.map(mapProduct);
    if (isPreview || isDesignMode) {
      return PREVIEW_SAMPLE_PRODUCTS.map((item, idx) => ({
        ...item,
        image: pickMSales1FallbackImage(idx),
      }));
    }
    return [];
  }, [catalog, isPreview, isDesignMode]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const out = allProducts.filter((p) => {
      if (activeCategory !== "all") {
        const matchId = p.categoryId === activeCategory;
        const matchName =
          (p.category ?? "").toLowerCase() === activeCategory.toLowerCase();
        if (!matchId && !matchName) return false;
      }
      if (term) {
        return (
          p.name.toLowerCase().includes(term) ||
          (p.category ?? "").toLowerCase().includes(term)
        );
      }
      return true;
    });

    if (sortBy === "price-asc") {
      return [...out].sort(
        (a, b) => (a.discount_price ?? a.price) - (b.discount_price ?? b.price),
      );
    }
    if (sortBy === "price-desc") {
      return [...out].sort(
        (a, b) => (b.discount_price ?? b.price) - (a.discount_price ?? a.price),
      );
    }
    if (sortBy === "name") {
      return [...out].sort((a, b) => a.name.localeCompare(b.name));
    }
    return out;
  }, [allProducts, activeCategory, query, sortBy]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const headingId = `${sectionId}-heading`;

  return (
    <div className="w-full bg-[#EDEDED] text-[var(--brand-text,#000000)]">
      {/* Header Band */}
      <section className="w-full bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#EDEDED)] px-6 py-12 @sm:py-14 text-center">
        <div
          className="mx-auto"
          style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
        >
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h1"
            label="Page Heading"
            defaultText={heading}
            className="text-[32px] @sm:text-[40px] font-semibold leading-[1.2] tracking-[-0.02em]"
          />
          {subtitle ? (
            <p className="mx-auto mt-3 max-w-[560px] text-[14px] @sm:text-[15px] leading-[1.6] text-[var(--brand-text-muted,#6C7073)]">
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="subtitle"
                value={subtitle}
                fallback="Explore our catalog"
                singleLine={false}
                label="Catalog Subtitle"
              />
            </p>
          ) : null}
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="w-full bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#EDEDED)] px-4 @sm:px-6 py-4">
        <div
          className="mx-auto flex flex-col gap-3"
          style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
        >
          <div className="flex flex-col gap-3 @md:flex-row @md:items-center @md:justify-between">
            {showSearch ? (
              <div className="relative w-full @md:max-w-sm">
                <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--brand-text-muted,#6C7073)]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  className="min-h-[42px] w-full rounded-[4px] border border-[var(--brand-border-strong,#CCCCCC)] bg-[var(--brand-surface,#FFFFFF)] pl-10 pr-4 text-[16px] @sm:text-[14px] text-[var(--brand-text,#000000)] placeholder:text-[var(--brand-text-muted,#6C7073)] focus:border-[var(--brand-primary,#0070D5)] focus:outline-none"
                />
              </div>
            ) : (
              <div />
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {showSort ? (
                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as typeof sortBy)
                  }
                  className="min-h-[42px] rounded-[4px] border border-[var(--brand-border-strong,#CCCCCC)] bg-[var(--brand-surface,#FFFFFF)] px-3 py-2 text-[13px] font-medium focus:border-[var(--brand-primary,#0070D5)] focus:outline-none"
                >
                  <option value="default">{sortDefaultLabel}</option>
                  <option value="price-asc">{sortPriceAscLabel}</option>
                  <option value="price-desc">{sortPriceDescLabel}</option>
                  <option value="name">{sortNameLabel}</option>
                </select>
              ) : null}

              {showCompareButton && allProducts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (isEditMode) return;
                    openMSales1Compare(storeSlug, {
                      productIds: filtered.slice(0, 3).map((p) => p.id),
                    });
                  }}
                  className="min-h-[42px] rounded-full border border-[var(--brand-border-strong,#6C7073)] px-5 py-2 text-[13px] font-medium transition-[border-color,color,transform] duration-150 hover:border-[var(--brand-primary,#0070D5)] hover:text-[var(--brand-primary,#0070D5)] active:scale-[0.96] cursor-pointer"
                >
                  <OS2InlineSettingText
                    scope={scope}
                    sectionId={sectionId}
                    settingKey="compareButtonLabel"
                    value={compareButtonLabel}
                    fallback="Compare"
                    label="Compare Button Label"
                  />
                </button>
              ) : null}
            </div>
          </div>

          {showCategoryPills && categories.length > 0 ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setActiveCategory("all");
                  setCurrentPage(1);
                }}
                className={`min-h-[36px] shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                  activeCategory === "all"
                    ? "text-white"
                    : "border border-[var(--brand-border,#EDEDED)] bg-[#F5F6F7] text-[var(--brand-text,#303233)] hover:bg-[#EDEDED]"
                }`}
                style={
                  activeCategory === "all"
                    ? {
                        backgroundColor: "var(--brand-primary, #0070D5)",
                        color: "var(--brand-on-primary, #FFFFFF)",
                      }
                    : undefined
                }
              >
                {allCategoryLabel} ({allProducts.length})
              </button>
              {categories.map((cat) => {
                const isSelected = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setCurrentPage(1);
                    }}
                    className={`min-h-[36px] shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? "text-white"
                        : "border border-[var(--brand-border,#EDEDED)] bg-[#F5F6F7] text-[var(--brand-text,#303233)] hover:bg-[#EDEDED]"
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: "var(--brand-primary, #0070D5)",
                            color: "var(--brand-on-primary, #FFFFFF)",
                          }
                        : undefined
                    }
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {/* Grid */}
      <section
        className={`w-full px-4 @sm:px-6 ${readMSales1PaddingY(settings.paddingY, "py-10 @md:py-12")}`}
      >
        <div
          className="mx-auto"
          style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
        >
          {pageItems.length === 0 ? (
            <div className="rounded-[4px] bg-[var(--brand-surface,#FFFFFF)] px-6 py-16 text-center">
              <p className="text-[16px] font-semibold">{emptyHeading}</p>
              <p className="mt-1.5 text-[14px] text-[var(--brand-text-muted,#6C7073)]">
                {emptyBody}
              </p>
              {(query || activeCategory !== "all") ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveCategory("all");
                    setCurrentPage(1);
                  }}
                  className="mt-5 min-h-[40px] rounded-full border border-[var(--brand-border-strong,#6C7073)] px-5 py-2 text-[13px] font-medium hover:border-[var(--brand-primary,#0070D5)] hover:text-[var(--brand-primary,#0070D5)] transition-colors duration-150 cursor-pointer"
                >
                  {resetFiltersLabel}
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className={`grid grid-cols-1 gap-4 ${cols}`}>
                {pageItems.map((product, idx) => (
                  <MSales1ProductCard
                    key={product.id}
                    product={product}
                    storeSlug={storeSlug}
                    index={idx}
                    primaryActionLabel={primaryActionLabel}
                    secondaryActionLabel={secondaryActionLabel}
                    soldOutLabel={soldOutLabel}
                    selectOptionsLabel={selectOptionsLabel}
                    outOfStockBadge={outOfStockBadge}
                    saleBadge={saleBadge}
                    inlineEdit={{ scope, sectionId }}
                  />
                ))}
              </div>

              {totalPages > 1 ? (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      if (!isDesignMode) window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="min-h-[40px] rounded-full border border-[var(--brand-border-strong,#CCCCCC)] bg-[var(--brand-surface,#FFFFFF)] px-5 text-[13px] font-medium disabled:opacity-40 hover:border-[var(--brand-primary,#0070D5)] transition-colors duration-150 cursor-pointer disabled:cursor-default"
                  >
                    {prevLabel}
                  </button>
                  <span className="px-3 text-[13px] font-medium tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      if (!isDesignMode) window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="min-h-[40px] rounded-full border border-[var(--brand-border-strong,#CCCCCC)] bg-[var(--brand-surface,#FFFFFF)] px-5 text-[13px] font-medium disabled:opacity-40 hover:border-[var(--brand-primary,#0070D5)] transition-colors duration-150 cursor-pointer disabled:cursor-default"
                  >
                    {nextLabel}
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId]}
        />
      )}
    </div>
  );
}

/* ============================================================================
   MAIN CATEGORY DETAIL (STUDIO SHOWCASE)
   ============================================================================ */

export function MainCategorySection({
  sectionId,
  scope,
  settings,
  canvas,
  catalog,
  storeSlug,
  routeEntity,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const checkout = useOptionalStorefrontCheckout();

  const categoryName =
    routeEntity.kind === "category"
      ? routeEntity.category.name
      : catalog?.categories?.[0]?.name || "Featured Collection";
  const categoryDesc =
    routeEntity.kind === "category" && routeEntity.category.description
      ? routeEntity.category.description
      : "Discover curated items crafted for dependable daily performance.";

  const products: UIProduct[] = useMemo(() => {
    if (routeEntity.kind === "category" && routeEntity.products.length > 0) {
      return routeEntity.products;
    }
    const raw = catalog?.products ?? [];
    if (raw.length > 0) return raw.map(mapProduct);
    if (isPreview || isDesignMode) {
      return PREVIEW_SAMPLE_PRODUCTS.map((item, idx) => ({
        ...item,
        image: pickMSales1FallbackImage(idx),
      }));
    }
    return [];
  }, [routeEntity, catalog, isPreview, isDesignMode]);

  const popularProducts: UIProduct[] = useMemo(() => {
    const ids = new Set(products.map((p) => p.id));
    const others = (catalog?.products ?? [])
      .map(mapProduct)
      .filter((p) => !ids.has(p.id));
    if (others.length > 0) return others.slice(0, 4);
    if (isPreview || isDesignMode) return products.slice(0, 2);
    return [];
  }, [products, catalog, isPreview, isDesignMode]);

  const showHeroStage = settings.showHeroStage !== false;
  const showCompareStrip = settings.showCompareStrip !== false;
  const compareButtonLabel =
    typeof settings.compareButtonLabel === "string" &&
    settings.compareButtonLabel.trim()
      ? settings.compareButtonLabel.trim()
      : "Compare Products";
  const showMorePopular = settings.showMorePopular !== false;
  const morePopularHeading =
    typeof settings.morePopularHeading === "string" &&
    settings.morePopularHeading.trim()
      ? settings.morePopularHeading.trim()
      : "More Popular Products";
  const primaryActionLabel =
    typeof settings.primaryActionLabel === "string" &&
    settings.primaryActionLabel.trim()
      ? settings.primaryActionLabel.trim()
      : "Buy Now";
  const secondaryActionLabel =
    typeof settings.secondaryActionLabel === "string" &&
    settings.secondaryActionLabel.trim()
      ? settings.secondaryActionLabel.trim()
      : "Learn More";
  const soldOutLabel =
    typeof settings.soldOutLabel === "string" && settings.soldOutLabel.trim()
      ? settings.soldOutLabel.trim()
      : "Sold Out";
  const selectOptionsLabel =
    typeof settings.selectOptionsLabel === "string" &&
    settings.selectOptionsLabel.trim()
      ? settings.selectOptionsLabel.trim()
      : "Select Options";
  const outOfStockBadge =
    typeof settings.outOfStockBadge === "string" &&
    settings.outOfStockBadge.trim()
      ? settings.outOfStockBadge.trim()
      : "Out of stock";
  const saleBadge =
    typeof settings.saleBadge === "string" && settings.saleBadge.trim()
      ? settings.saleBadge.trim()
      : "Sale";
  const pricePrefix =
    typeof settings.pricePrefix === "string" ? settings.pricePrefix : "From ";

  const heroProduct = showHeroStage ? products[0] : undefined;
  const gridProducts = heroProduct ? products.slice(1) : products;
  const compareProducts = products.slice(0, 3);
  const compareLabels = [
    typeof settings.compareLabel1 === "string" && settings.compareLabel1.trim()
      ? settings.compareLabel1.trim()
      : "Flagship",
    typeof settings.compareLabel2 === "string" && settings.compareLabel2.trim()
      ? settings.compareLabel2.trim()
      : "Popular",
    typeof settings.compareLabel3 === "string" && settings.compareLabel3.trim()
      ? settings.compareLabel3.trim()
      : "Essential",
  ];

  const buyProduct = (e: React.MouseEvent, product: UIProduct) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDesignMode || !checkout) return;
    const isSoldOut = !product.available || product.quantity <= 0;
    if (isSoldOut) return;
    const options = Array.isArray(product.options) ? product.options : [];
    const payload: CheckoutProductInput = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      discount_price: product.discount_price,
      quantity: product.quantity,
      image: product.image,
      options,
    };
    if (options.length > 0) {
      checkout.openQuickVariant(payload, "add_to_cart");
    } else {
      checkout.addItem(buildCartItemFromProduct(payload, null, 1));
      checkout.openCart();
    }
  };

  const titleId = `${sectionId}-title`;

  return (
    <div className="w-full bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#303233)]">
      {/* Category Header Band */}
      <section className="w-full bg-[var(--brand-surface,#FFFFFF)] px-6 pb-10 @sm:pb-12 pt-12 @sm:pt-14 text-center">
        <div
          className="mx-auto"
          style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
        >
          <OS2CanvasText
            id={titleId}
            canvas={canvas}
            as="h1"
            label="Category Title"
            readOnly={true}
            defaultText={categoryName}
            className="text-[32px] @sm:text-[40px] font-semibold leading-[1.2] tracking-[-0.02em]"
          />
          <p className="mx-auto mt-3 max-w-[560px] text-[14px] leading-[1.6] text-[var(--brand-text-muted,#6C7073)]">
            {categoryDesc}
          </p>
        </div>
      </section>

      {/* Featured Full-Bleed Dark Hero Stage */}
      {heroProduct ? (
        <section
          className="flex min-h-[500px] @md:min-h-[560px] w-full flex-col items-center justify-between overflow-hidden px-5 pt-12 pb-8 text-center text-white"
          style={HERO_STUDIO_STAGE_STYLE}
        >
          <div className="mx-auto max-w-3xl pb-6">
            <p className="text-[12px] text-[#CCCCCC]">
              {heroProduct.category || categoryName}
            </p>
            <h2 className="mt-1 text-[32px] @sm:text-[42px] font-semibold leading-[1.18] tracking-[-0.03em]">
              {heroProduct.name}
            </h2>
            <p className="mt-1.5 text-[15px] text-[#EDEDED] tabular-nums">
              {formatNaira(
                heroProduct.discount_price &&
                  heroProduct.discount_price < heroProduct.price
                  ? heroProduct.discount_price
                  : heroProduct.price,
              )}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={(e) => buyProduct(e, heroProduct)}
                className="min-h-[40px] rounded-full px-6 py-2 text-[13px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] cursor-pointer"
                style={{
                  backgroundColor: "var(--brand-primary, #0070D5)",
                  color: "var(--brand-on-primary, #FFFFFF)",
                }}
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="primaryActionLabel"
                  value={primaryActionLabel}
                  fallback="Buy Now"
                  label="Primary CTA Label"
                />
              </button>
              <Link
                href={resolveHref(`/p/${heroProduct.slug || heroProduct.id}`)}
                draggable={isEditMode ? false : undefined}
                onClick={(e) => {
                  if (isDesignMode) {
                    e.preventDefault();
                    if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
                  }
                }}
                className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-white/75 px-6 py-2 text-[13px] font-medium text-white transition-[background-color,border-color,transform] duration-150 hover:border-white hover:bg-white/15 active:scale-[0.96]"
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="secondaryActionLabel"
                  value={secondaryActionLabel}
                  fallback="Learn More"
                  label="Secondary CTA Label"
                />
              </Link>
            </div>
          </div>

          <div className="w-full max-w-[760px] aspect-[16/9] overflow-hidden rounded-[4px] outline outline-1 outline-white/10">
            <img
              src={heroProduct.image || pickMSales1FallbackImage(0)}
              alt={heroProduct.name}
              className="h-full w-full object-cover"
            />
          </div>
        </section>
      ) : null}

      {/* Alternating 2-Up Studio Showcase Grid */}
      {gridProducts.length > 0 ? (
        <section className="w-full bg-[var(--brand-surface,#FFFFFF)] px-0 @sm:px-3 pb-3 pt-3">
          <div className="grid w-full grid-cols-1 gap-3 @md:grid-cols-2">
            {gridProducts.map((product, idx) => {
              const { style: tileStyle, isDark } = readMSales1StudioTileStyle(idx);
              const productHref = resolveHref(`/p/${product.slug || product.id}`);
              const effectivePrice =
                product.discount_price && product.discount_price < product.price
                  ? product.discount_price
                  : product.price;
              const isSoldOut = !product.available || product.quantity <= 0;

              return (
                <article
                  key={product.id}
                  style={tileStyle}
                  className="group flex min-h-[480px] flex-col items-center justify-between overflow-hidden rounded-[4px] text-center"
                >
                  <div className="px-6 pb-5 pt-10">
                    <p
                      className={`text-[12px] ${
                        isDark ? "text-[#B5B8BC]" : "text-[#6C7073]"
                      }`}
                    >
                      {product.category || categoryName}
                    </p>
                    <h3
                      className={`mt-1 text-[26px] @sm:text-[30px] font-semibold leading-[1.2] tracking-[-0.02em] ${
                        isDark ? "text-white" : "text-[#000000]"
                      }`}
                    >
                      {product.name}
                    </h3>
                    <p
                      className={`mt-1.5 text-[14px] tabular-nums ${
                        isDark ? "text-[#EDEDED]" : "text-[#595959]"
                      }`}
                    >
                      {formatNaira(effectivePrice)}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={isSoldOut || (!isDesignMode && !checkout)}
                        onClick={(e) => buyProduct(e, product)}
                        className="min-h-[38px] rounded-full px-5 py-1.5 text-[13px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] disabled:opacity-45 cursor-pointer"
                        style={{
                          backgroundColor: "var(--brand-primary, #0070D5)",
                          color: "var(--brand-on-primary, #FFFFFF)",
                        }}
                      >
                        {isSoldOut ? (
                          soldOutLabel
                        ) : (
                          <OS2InlineSettingText
                            scope={scope}
                            sectionId={sectionId}
                            settingKey="primaryActionLabel"
                            value={primaryActionLabel}
                            fallback="Buy Now"
                            label="Primary CTA Label"
                          />
                        )}
                      </button>
                      <Link
                        href={productHref}
                        draggable={isEditMode ? false : undefined}
                        onClick={(e) => {
                          if (isDesignMode) {
                            e.preventDefault();
                            if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
                          }
                        }}
                        className={`inline-flex min-h-[38px] items-center justify-center rounded-full border px-5 py-1.5 text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96] ${
                          isDark
                            ? "border-white/75 text-white hover:bg-white/15"
                            : "border-[#303233] text-[#303233] hover:bg-[#303233] hover:text-white"
                        }`}
                      >
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          settingKey="secondaryActionLabel"
                          value={secondaryActionLabel}
                          fallback="Learn More"
                          label="Secondary CTA Label"
                        />
                      </Link>
                    </div>
                  </div>
                  <div className="mx-6 mb-6 aspect-[4/3] w-[calc(100%-3rem)] max-w-[460px] overflow-hidden rounded-[4px] outline outline-1 outline-black/10">
                    <img
                      src={product.image || pickMSales1FallbackImage(idx + 1)}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Quick 3-Product Series Comparison Strip */}
      {showCompareStrip && compareProducts.length > 0 ? (
        <section className="w-full bg-[var(--brand-surface,#FFFFFF)] px-6 pb-16 pt-14">
          <div
            className="mx-auto"
            style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
          >
            <div className="grid grid-cols-1 gap-5 @sm:grid-cols-3">
              {compareProducts.map((p, idx) => {
                const effectivePrice =
                  p.discount_price && p.discount_price < p.price
                    ? p.discount_price
                    : p.price;
                const optionsCount = Array.isArray(p.options)
                  ? p.options.length
                  : 0;
                return (
                  <Link
                    key={p.id}
                    href={resolveHref(`/p/${p.slug || p.id}`)}
                    onClick={(e) => {
                      if (isDesignMode) {
                        e.preventDefault();
                        onNavigateInEditor?.("/product/[id]");
                      }
                    }}
                    className="rounded-[4px] bg-[#F7F8F9] p-6 text-center transition-colors duration-150 hover:bg-[#EDEDED]"
                  >
                    <span className="mb-1 inline-block text-[11px] font-medium text-[#6C7073]">
                      {compareLabels[idx] ?? "Featured"}
                    </span>
                    <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#303233]">
                      {p.name}
                    </h3>
                    <p className="mt-1 text-[13px] text-[#595959] tabular-nums">
                      {pricePrefix}{formatNaira(effectivePrice)}
                    </p>
                    <dl className="mt-4 space-y-2 border-t border-[#E5E7EB] pt-4 text-[12px]">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#6C7073]">Category</dt>
                        <dd className="text-right font-medium text-[#303233]">
                          {p.category || categoryName}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#6C7073]">Availability</dt>
                        <dd className="text-right font-medium text-[#303233]">
                          {p.available && p.quantity > 0 ? "In stock" : "Out of stock"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#6C7073]">Options</dt>
                        <dd className="text-right font-medium text-[#303233] tabular-nums">
                          {optionsCount > 0 ? `${optionsCount} variants` : "Standard"}
                        </dd>
                      </div>
                    </dl>
                  </Link>
                );
              })}
            </div>
            <div className="mt-9 text-center">
              <button
                type="button"
                onClick={() => {
                  if (isEditMode) return;
                  openMSales1Compare(storeSlug, {
                    title: `Compare ${categoryName}`,
                    productIds: compareProducts.map((p) => p.id),
                  });
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#6C7073] px-7 py-2.5 text-[13px] @sm:text-[14px] font-medium text-[#303233] transition-[border-color,color,transform] duration-150 hover:border-[var(--brand-primary,#0070D5)] hover:text-[var(--brand-primary,#0070D5)] active:scale-[0.96] cursor-pointer"
              >
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="compareButtonLabel"
                  value={compareButtonLabel}
                  fallback="Compare Products"
                  label="Compare Button Label"
                />
                <span aria-hidden="true">&rsaquo;</span>
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* More Popular Products */}
      {showMorePopular && popularProducts.length > 0 ? (
        <section className="w-full bg-[#EDEDED] px-6 pb-16 pt-14">
          <div
            className="mx-auto"
            style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
          >
            <h2 className="mb-8 text-center text-[28px] @sm:text-[32px] font-semibold leading-[1.25] tracking-[-0.02em]">
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="morePopularHeading"
                value={morePopularHeading}
                fallback="More Popular Products"
                label="Popular Heading"
              />
            </h2>
            <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
              {popularProducts.map((item, idx) => (
                <MSales1ProductCard
                  key={item.id}
                  product={item}
                  storeSlug={storeSlug}
                  index={idx + 2}
                  primaryActionLabel={primaryActionLabel}
                  secondaryActionLabel={secondaryActionLabel}
                  soldOutLabel={soldOutLabel}
                  selectOptionsLabel={selectOptionsLabel}
                  outOfStockBadge={outOfStockBadge}
                  saleBadge={saleBadge}
                  inlineEdit={{ scope, sectionId }}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[titleId]}
        />
      )}
    </div>
  );
}

/* ============================================================================
   MAIN PRODUCT DETAIL (STUDIO 2-COLUMN SPLIT)
   ============================================================================ */

export function MainProductSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  storeData,
  catalog,
  storeSlug,
  routeEntity,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const checkout = useOptionalStorefrontCheckout();
  const galleryRef = useRef<HTMLDivElement | null>(null);

  const firstCatalogProduct = catalog?.products?.[0];
  const product: Product = useMemo(() => {
    if (routeEntity.kind === "product") return routeEntity.product;
    if (firstCatalogProduct) {
      return catalogProductToDetailProduct(firstCatalogProduct);
    }
    return SAMPLE_MSALES1_PRODUCT;
  }, [routeEntity, firstCatalogProduct]);

  const recommendedLimit =
    typeof settings.recommendedLimit === "number" &&
    Number.isFinite(settings.recommendedLimit)
      ? Math.max(2, Math.min(8, settings.recommendedLimit))
      : 4;

  const recommendedProducts: UIProduct[] = useMemo(() => {
    if (routeEntity.kind === "product" && routeEntity.recommended.length > 0) {
      return routeEntity.recommended
        .slice(0, recommendedLimit)
        .map(detailProductToUIProduct);
    }
    const others = (catalog?.products ?? [])
      .map(mapProduct)
      .filter((p) => p.id !== product.id);
    if (others.length > 0) return others.slice(0, recommendedLimit);
    if (isPreview || isDesignMode) {
      return PREVIEW_SAMPLE_PRODUCTS.slice(0, recommendedLimit).map((item, idx) => ({
        ...item,
        image: pickMSales1FallbackImage(idx),
      }));
    }
    return [];
  }, [routeEntity, recommendedLimit, catalog, product.id, isPreview, isDesignMode]);

  const [selectedOptionName, setSelectedOptionName] = useState(
    product.options[0]?.name ?? "",
  );
  const [qty, setQty] = useState(1);
  const [currentImageIdx, setCurrentImageIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<"configure" | "delivery">("configure");
  const [copied, setCopied] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const effectiveSelectedOption = product.options.some(
    (opt) => opt.name === selectedOptionName,
  )
    ? selectedOptionName
    : (product.options[0]?.name ?? "");
  const activeOption = product.options.find(
    (opt) => opt.name === effectiveSelectedOption,
  );
  const hasVariantOverride = Boolean(activeOption && activeOption.price > 0);
  const unitPrice = resolveCheckoutUnitPrice(product, activeOption ?? null);
  const totalPrice = unitPrice * qty;
  const hasDiscount =
    !hasVariantOverride &&
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.price;
  const isOutOfStock = product.quantity <= 0;

  const images =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [{ image: pickMSales1FallbackImage(0), is_thumbnail: true }];
  const safeImageIdx = Math.min(currentImageIdx, images.length - 1);

  const readProductSetting = (key: string, fallback: string) =>
    typeof settings[key] === "string" && (settings[key] as string).trim()
      ? (settings[key] as string).trim()
      : fallback;

  const showBreadcrumb = settings.showBreadcrumb !== false;
  const showSpecsPanel = settings.showSpecsPanel !== false;
  const defaultOptionLabel = readProductSetting("defaultOptionLabel", "Standard");
  const showDeliveryTab = settings.showDeliveryTab !== false;
  const configureTabLabel = readProductSetting("configureTabLabel", "Configure & Buy");
  const deliveryTitle = readProductSetting("deliveryTitle", "Delivery & Returns");
  const deliveryCopy = readProductSetting(
    "deliveryCopy",
    "Fast order dispatch with tracking updates. Returns and exchanges are available on eligible items in original condition.",
  );
  const warrantyTitle = readProductSetting("warrantyTitle", "Quality Guarantee");
  const warrantyCopy = readProductSetting(
    "warrantyCopy",
    "Every item is inspected before dispatch and backed by responsive store support.",
  );
  const quantityLabel = readProductSetting("quantityLabel", "Quantity");
  const totalLabel = readProductSetting("totalLabel", "Total");
  const addedLabel = readProductSetting("addedLabel", "Added to Bag");
  const copyLinkLabel = readProductSetting("copyLinkLabel", "Copy Link");
  const copiedLabel = readProductSetting("copiedLabel", "Link Copied");
  const whatsappShareLabel = readProductSetting(
    "whatsappShareLabel",
    "Share on WhatsApp",
  );
  const primaryActionLabel = readProductSetting("primaryActionLabel", "Buy Now");
  const secondaryActionLabel = readProductSetting(
    "secondaryActionLabel",
    "Learn More",
  );
  const showRecommended = settings.showRecommended !== false;
  const recommendedHeading = resolveDynamicString(
    typeof settings.recommendedHeading === "string"
      ? settings.recommendedHeading
      : "More From {{ store.name }}",
    { storeName: storeData.store_name, product },
  );
  const showStickyMobileBar = settings.showStickyMobileBar !== false;
  const aspectClass =
    settings.galleryAspect === "portrait" ? "aspect-[4/5]" : "aspect-square";

  const scrollToSlide = (idx: number) => {
    const el = galleryRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.offsetWidth, behavior: "smooth" });
    setCurrentImageIdx(idx);
  };

  const handleAddToBag = () => {
    if (isDesignMode || !checkout || isOutOfStock) return;
    checkout.addItem(buildCartItemFromProduct(product, activeOption ?? null, qty));
    checkout.openCart();
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleBuyNow = () => {
    if (isDesignMode || !checkout || isOutOfStock) return;
    checkout.buyNow(product, activeOption ?? null, qty);
  };

  const handleCopyShare = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const categoryLabel = product.category?.name || "Catalog";
  const whatsappShareHref =
    typeof window !== "undefined"
      ? `https://wa.me/?text=${encodeURIComponent(`${product.name} — ${window.location.href}`)}`
      : `https://wa.me/?text=${encodeURIComponent(product.name)}`;

  const buyBlock = blockOrder
    .map((id) => blocks[id])
    .find((b) => b && !b.disabled && b.type === "buy_buttons");
  const addLabel =
    typeof buyBlock?.settings.ctaLabel === "string" &&
    buyBlock.settings.ctaLabel.trim()
      ? buyBlock.settings.ctaLabel.trim()
      : "Add to Bag";
  const soldOutLabel =
    typeof buyBlock?.settings.soldOutLabel === "string" &&
    buyBlock.settings.soldOutLabel.trim()
      ? buyBlock.settings.soldOutLabel.trim()
      : "Out of Stock";

  return (
    <div
      className={`w-full bg-[#EDEDED] text-[var(--brand-text,#000000)] ${
        isDesignMode || !showStickyMobileBar ? "pb-10" : "pb-24 @lg:pb-12"
      }`}
    >
      <div
        className={`mx-auto px-4 @sm:px-6 ${readMSales1PaddingY(settings.paddingY, "py-8 @sm:py-12")}`}
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {showBreadcrumb ? (
          <Link
            href={resolveHref("/categories")}
            draggable={isEditMode ? false : undefined}
            onClick={(e) => {
              if (isDesignMode) {
                e.preventDefault();
                if (!linksDisabled) onNavigateInEditor?.("/categories");
              }
            }}
            className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--brand-text-secondary,#595959)] transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
          >
            <span aria-hidden="true">&larr;</span>
            <span>{categoryLabel}</span>
          </Link>
        ) : null}

        {/* Elevated Studio 2-Column Split Card */}
        <div className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-black/5 bg-[var(--brand-surface,#FFFFFF)] shadow-[0_16px_24px_rgba(0,0,0,0.08)] @lg:grid-cols-2">
          {/* LEFT: Gallery + Quick Specs */}
          <div className="flex flex-col bg-[#F5F6F7] p-5 @sm:p-8">
            <div className="group relative overflow-hidden rounded-[4px] bg-[#E8EAED] outline outline-1 outline-black/10">
              <div
                ref={galleryRef}
                onScroll={() => {
                  const el = galleryRef.current;
                  if (!el || el.offsetWidth === 0) return;
                  setCurrentImageIdx(Math.round(el.scrollLeft / el.offsetWidth));
                }}
                className="flex w-full snap-x snap-mandatory overflow-x-auto"
              >
                {images.map((img, i) => (
                  <div
                    key={`${img.image}-${i}`}
                    className={`relative w-full min-w-full snap-center ${aspectClass}`}
                  >
                    <img
                      src={img.image}
                      alt={`${product.name} view ${i + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>

              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    disabled={safeImageIdx === 0}
                    onClick={() => scrollToSlide(Math.max(0, safeImageIdx - 1))}
                    className="hidden @md:flex absolute left-3 top-1/2 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#303233] opacity-0 transition-opacity duration-150 group-hover:opacity-100 disabled:opacity-0 cursor-pointer"
                  >
                    <ChevronLeftIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    disabled={safeImageIdx === images.length - 1}
                    onClick={() =>
                      scrollToSlide(Math.min(images.length - 1, safeImageIdx + 1))
                    }
                    className="hidden @md:flex absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#303233] opacity-0 transition-opacity duration-150 group-hover:opacity-100 disabled:opacity-0 cursor-pointer"
                  >
                    <ChevronRightIcon className="h-4 w-4" />
                  </button>
                </>
              ) : null}

              <div className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#303233] tabular-nums">
                {safeImageIdx + 1} / {images.length}
              </div>
            </div>

            {images.length > 1 ? (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={`${img.image}-thumb-${i}`}
                    type="button"
                    aria-label={`Select image ${i + 1}`}
                    onClick={() => scrollToSlide(i)}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded-[4px] border-2 transition-colors duration-150 cursor-pointer ${
                      i === safeImageIdx
                        ? "border-[var(--brand-primary,#0070D5)]"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}

            {showSpecsPanel ? (
              <dl className="mt-6 space-y-2.5 border-t border-black/10 pt-5 text-[13px]">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6C7073]">Category</dt>
                  <dd className="text-right font-medium text-[#303233]">
                    {categoryLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6C7073]">Availability</dt>
                  <dd className="text-right font-medium text-[#303233] tabular-nums">
                    {isOutOfStock
                      ? "Out of stock"
                      : `${product.quantity} in stock`}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6C7073]">Options</dt>
                  <dd className="text-right font-medium text-[#303233] tabular-nums">
                    {product.options.length > 0
                      ? `${product.options.length} configurations`
                      : defaultOptionLabel}
                  </dd>
                </div>
              </dl>
            ) : null}
          </div>

          {/* RIGHT: Composable Purchase Panel */}
          <div className="flex flex-col justify-between p-5 @sm:p-8">
            <div className="space-y-5">
              {showDeliveryTab ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-builder-ui={isDesignMode ? "true" : undefined}
                    onClick={() => setActiveTab("configure")}
                    className={`min-h-[36px] rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                      activeTab === "configure"
                        ? "text-white"
                        : "bg-[#EDEDED] text-[#303233] hover:bg-[#E2E4E7]"
                    }`}
                    style={
                      activeTab === "configure"
                        ? {
                            backgroundColor: "var(--brand-primary, #0070D5)",
                            color: "var(--brand-on-primary, #FFFFFF)",
                          }
                        : undefined
                    }
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="configureTabLabel"
                      value={configureTabLabel}
                      fallback="Configure & Buy"
                      label="Configure Tab Label"
                    />
                  </button>
                  <button
                    type="button"
                    data-builder-ui={isDesignMode ? "true" : undefined}
                    onClick={() => setActiveTab("delivery")}
                    className={`min-h-[36px] rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                      activeTab === "delivery"
                        ? "text-white"
                        : "bg-[#EDEDED] text-[#303233] hover:bg-[#E2E4E7]"
                    }`}
                    style={
                      activeTab === "delivery"
                        ? {
                            backgroundColor: "var(--brand-primary, #0070D5)",
                            color: "var(--brand-on-primary, #FFFFFF)",
                          }
                        : undefined
                    }
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey="deliveryTitle"
                      value={deliveryTitle}
                      fallback="Delivery & Returns"
                      label="Delivery Tab Label"
                    />
                  </button>
                </div>
              ) : null}

              {activeTab === "delivery" ? (
                <div className="space-y-4 text-[14px]">
                  <div className="rounded-[4px] bg-[#F5F6F7] p-5">
                    <h3 className="font-semibold text-[#000000]">
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="deliveryTitle"
                        value={deliveryTitle}
                        fallback="Delivery & Returns"
                        label="Delivery Heading"
                      />
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-[1.65] text-[#595959]">
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="deliveryCopy"
                        value={deliveryCopy}
                        fallback=""
                        singleLine={false}
                        label="Delivery Copy"
                      />
                    </p>
                  </div>
                  <div className="rounded-[4px] bg-[#F5F6F7] p-5">
                    <h3 className="font-semibold text-[#000000]">
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="warrantyTitle"
                        value={warrantyTitle}
                        fallback="Quality Guarantee"
                        label="Guarantee Heading"
                      />
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-[1.65] text-[#595959]">
                      <OS2InlineSettingText
                        scope={scope}
                        sectionId={sectionId}
                        settingKey="warrantyCopy"
                        value={warrantyCopy}
                        fallback=""
                        singleLine={false}
                        label="Guarantee Copy"
                      />
                    </p>
                  </div>
                </div>
              ) : (
                blockOrder.map((blockId) => {
                  const block = blocks[blockId];
                  if (!block || block.disabled) return null;

                  if (block.type === "title") {
                    return (
                      <div key={blockId}>
                        <p className="text-[12px] text-[#6C7073]">
                          {categoryLabel}
                        </p>
                        <h1 className="mt-1 text-[26px] @sm:text-[30px] font-semibold leading-[1.2] tracking-[-0.02em]">
                          {product.name}
                        </h1>
                      </div>
                    );
                  }

                  if (block.type === "price") {
                    return (
                      <div
                        key={blockId}
                        className="flex flex-wrap items-baseline gap-2.5 tabular-nums"
                      >
                        <span className="text-[22px] font-semibold">
                          {formatNaira(unitPrice)}
                        </span>
                        {hasDiscount ? (
                          <span className="text-[14px] text-[#8C8C8C] line-through">
                            {formatNaira(product.price)}
                          </span>
                        ) : null}
                      </div>
                    );
                  }

                  if (block.type === "description") {
                    if (!product.description) return null;
                    return (
                      <p
                        key={blockId}
                        className="text-[14px] leading-[1.7] text-[#595959]"
                      >
                        {product.description}
                      </p>
                    );
                  }

                  if (block.type === "variant_picker") {
                    if (product.options.length === 0) return null;
                    const label =
                      typeof block.settings.label === "string" &&
                      block.settings.label.trim()
                        ? block.settings.label.trim()
                        : "Select Configuration";
                    return (
                      <div key={blockId} className="space-y-2.5">
                        <h2 className="text-[13px] font-semibold text-[#303233]">
                          <OS2InlineSettingText
                            scope={scope}
                            sectionId={sectionId}
                            blockId={blockId}
                            settingKey="label"
                            value={label}
                            fallback="Select Configuration"
                            label="Configuration Selector Label"
                          />
                        </h2>
                        <div className="space-y-2">
                          {product.options.map((opt) => {
                            const selected = opt.name === effectiveSelectedOption;
                            const optPrice = resolveCheckoutUnitPrice(product, opt);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setSelectedOptionName(opt.name)}
                                className={`w-full rounded-[4px] border p-3.5 text-left transition-colors duration-150 cursor-pointer ${
                                  selected
                                    ? "border-[var(--brand-primary,#0070D5)] bg-[#F0F7FE]"
                                    : "border-[#EDEDED] hover:border-[#6C7073]"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-3 text-[14px] font-semibold">
                                  <span>{opt.name}</span>
                                  <span className="tabular-nums">
                                    {formatNaira(optPrice)}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  if (block.type === "buy_buttons") {
                    const showBuyNow = block.settings.showBuyNow !== false;
                    const buyNowLabel =
                      typeof block.settings.buyNowLabel === "string" &&
                      block.settings.buyNowLabel.trim()
                        ? block.settings.buyNowLabel.trim()
                        : "Buy It Now";
                    return (
                      <div
                        key={blockId}
                        className="space-y-3 border-t border-[#EDEDED] pt-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] text-[#595959]">
                            {quantityLabel}
                          </span>
                          <div className="inline-flex items-center rounded-full border border-[#CCCCCC]">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => setQty((q) => Math.max(1, q - 1))}
                              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#EDEDED] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                            >
                              <MinusIcon className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[32px] text-center text-[13px] font-semibold tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() =>
                                setQty((q) =>
                                  Math.min(Math.max(1, product.quantity), q + 1),
                                )
                              }
                              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#EDEDED] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                            >
                              <PlusIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-baseline justify-between pt-1">
                          <span className="text-[13px] text-[#595959]">
                            {totalLabel}
                          </span>
                          <span className="text-[24px] font-semibold tracking-[-0.02em] tabular-nums">
                            {formatNaira(totalPrice)}
                          </span>
                        </div>

                        <div className="flex flex-col gap-2.5">
                          <button
                            type="button"
                            disabled={isOutOfStock || (!isDesignMode && !checkout)}
                            onClick={handleAddToBag}
                            className="min-h-[46px] w-full rounded-full py-3 text-[14px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] disabled:opacity-45 cursor-pointer"
                            style={{
                              backgroundColor: "var(--brand-primary, #0070D5)",
                              color: "var(--brand-on-primary, #FFFFFF)",
                            }}
                          >
                            {isOutOfStock ? (
                              soldOutLabel
                            ) : justAdded ? (
                              addedLabel
                            ) : (
                              <OS2InlineSettingText
                                scope={scope}
                                sectionId={sectionId}
                                blockId={blockId}
                                settingKey="ctaLabel"
                                value={addLabel}
                                fallback="Add to Bag"
                                label="Add to Bag Label"
                              />
                            )}
                          </button>
                          {showBuyNow && !isOutOfStock ? (
                            <button
                              type="button"
                              disabled={!isDesignMode && !checkout}
                              onClick={handleBuyNow}
                              className="min-h-[44px] w-full rounded-full border border-[#303233] py-2.5 text-[14px] font-medium text-[#303233] transition-[background-color,color,transform] duration-150 hover:bg-[#303233] hover:text-white active:scale-[0.96] cursor-pointer"
                            >
                              <OS2InlineSettingText
                                scope={scope}
                                sectionId={sectionId}
                                blockId={blockId}
                                settingKey="buyNowLabel"
                                value={buyNowLabel}
                                fallback="Buy It Now"
                                label="Buy It Now Label"
                              />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  }

                  if (block.type === "share") {
                    return (
                      <div
                        key={blockId}
                        className="flex flex-wrap items-center gap-3 pt-2 text-[12px] font-medium text-[#595959]"
                      >
                        <button
                          type="button"
                          onClick={handleCopyShare}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#EDEDED] px-3.5 py-1.5 transition-colors duration-150 hover:border-[#6C7073] hover:text-[#000000] cursor-pointer"
                        >
                          {copied ? (
                            <>
                              <CheckIcon className="h-3.5 w-3.5 text-[#0070D5]" />
                              <span>{copiedLabel}</span>
                            </>
                          ) : (
                            <>
                              <CopyIcon className="h-3.5 w-3.5" />
                              <OS2InlineSettingText
                                scope={scope}
                                sectionId={sectionId}
                                settingKey="copyLinkLabel"
                                value={copyLinkLabel}
                                fallback="Copy Link"
                                label="Copy Link Label"
                              />
                            </>
                          )}
                        </button>
                        <a
                          href={whatsappShareHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          draggable={isEditMode ? false : undefined}
                          onClick={(e) => {
                            if (isDesignMode) e.preventDefault();
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#EDEDED] px-3.5 py-1.5 transition-colors duration-150 hover:border-[#6C7073] hover:text-[#000000]"
                        >
                          <MessageCircleIcon className="h-3.5 w-3.5" />
                          <OS2InlineSettingText
                            scope={scope}
                            sectionId={sectionId}
                            settingKey="whatsappShareLabel"
                            value={whatsappShareLabel}
                            fallback="Share on WhatsApp"
                            label="WhatsApp Share Label"
                          />
                        </a>
                      </div>
                    );
                  }

                  return null;
                })
              )}
            </div>
          </div>
        </div>

        {/* Recommended Products */}
        {showRecommended && recommendedProducts.length > 0 ? (
          <section className="mt-14 @md:mt-16">
            <h2 className="mb-8 text-center text-[26px] @sm:text-[32px] font-semibold tracking-[-0.02em]">
              <OS2InlineSettingText
                scope={scope}
                sectionId={sectionId}
                settingKey="recommendedHeading"
                value={recommendedHeading}
                fallback="Recommended Products"
                label="Recommended Heading"
              />
            </h2>
            <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2 @lg:grid-cols-4">
              {recommendedProducts.map((item, idx) => (
                <MSales1ProductCard
                  key={item.id}
                  product={item}
                  storeSlug={storeSlug}
                  index={idx}
                  primaryActionLabel={primaryActionLabel}
                  secondaryActionLabel={secondaryActionLabel}
                  inlineEdit={{ scope, sectionId }}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Sticky Mobile Purchase Bar */}
      {!isDesignMode && showStickyMobileBar && !isOutOfStock ? (
        <div className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-between gap-3 border-t border-[#EDEDED] bg-[#FFFFFF] px-4 py-3 @lg:hidden">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-[#000000]">
              {product.name}
            </p>
            <p className="text-[12px] font-medium text-[#595959] tabular-nums">
              {formatNaira(totalPrice)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddToBag}
            className="min-h-[44px] shrink-0 rounded-full px-6 py-2 text-[13px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150"
            style={{
              backgroundColor: "var(--brand-primary, #0070D5)",
              color: "var(--brand-on-primary, #FFFFFF)",
            }}
          >
            {addLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}
