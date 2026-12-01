import React from "react";
import HeroUI from "../sections/hero-ui";
import ItemsGroupUI from "../sections/items-group-ui";
import FeaturedUI from "../sections/featured-ui";
import CategoriesUI from "../sections/categories-ui";
import FooterUI from "../sections/footer-ui";
import ProductGridUI from "../sections/product-grid-ui";
import {
  mapCategory,
  mapProduct,
  toBanner,
  UIProduct,
} from "@/src/storefront-core/catalog";
import {
  PREVIEW_SAMPLE_CATEGORIES,
  PREVIEW_SAMPLE_HOT_DEALS,
  PREVIEW_SAMPLE_PRODUCTS,
  PREVIEW_SAMPLE_RECENT,
} from "@/src/storefront-core/preview-sample-catalog";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import { DEFAULT_HOME_SECTIONS } from "@/src/templates/default-template/config";
import type {
  LayoutSectionProps,
  LayoutShape,
} from "@/src/storefront-core/layout-utils";
import type { OverlayType } from "@/src/storefront-core/overlay-presets";
import type { StorefrontStoreData } from "@/src/templates/template.types";

interface HomeSectionProps extends LayoutSectionProps {
  height?: string;
  backgroundImages?: string[];
  backgroundImage?: string;
  backgroundAnimation?: "none" | "crossfade" | "ken-burns";
  overlayStyle?: OverlayType;
  overlayOpacity?: number;
  position?: "start" | "center" | "end";
  columns?: number;
  showCategoryFilter?: boolean;
  showHotDeals?: boolean;
  showRecentlyAdded?: boolean;
  navLinks?: { label: string; url: string }[];
}

interface HomeLayoutShape extends LayoutShape {
  sectionProps?: Record<string, HomeSectionProps>;
}

interface HomeGlobalTemplate {
  bodyFont?: string;
  headingFont?: string;
  primaryColor?: string;
}

interface HomeUIProps {
  storeData: StorefrontStoreData;
  customLayout?: unknown;
  catalog?: StoreCatalogData | null;
  storeSlug?: string;
  isPreview?: boolean;
}

export default function HomeUI({
  storeData,
  customLayout,
  catalog,
  storeSlug = storeData?.slug || "store",
  isPreview = false,
}: HomeUIProps) {
  // 1. Extract Global Store Configurations (fonts/colors live inside globalTemplate JSON)
  const globalTemplate =
    (storeData.configuration?.globalTemplate as HomeGlobalTemplate | null) ||
    {};
  const bodyFont = globalTemplate.bodyFont || "inherit";
  const headingFont = globalTemplate.headingFont || "inherit";
  const primaryColor = globalTemplate.primaryColor || "#f97316";

  // 2. Extract layout and sections (already resolved for us in page.tsx)
  const layout: HomeLayoutShape =
    customLayout && typeof customLayout === "object"
      ? (customLayout as HomeLayoutShape)
      : {};
  const content = layout.content || {};
  const sectionProps = layout.sectionProps || {};

  const textColor = layout.textColor || {};
  const fontFamily = layout.fontFamily || {};
  const buttonBackgrounds = layout.buttonBackgrounds || {};
  const buttonBorderWidths = layout.buttonBorderWidths || {};
  const buttonBorderColors = layout.buttonBorderColors || {};
  const buttonRadii = layout.buttonRadii || {};
  const buttonLinks = layout.buttonLinks || {};

  const heroProps: HomeSectionProps = sectionProps["hero-1"] || {};
  const itemsGroupProps: HomeSectionProps = sectionProps["items-group"] || {};
  const featuredProps: HomeSectionProps = sectionProps["featured-1"] || {};
  const categoriesProps: HomeSectionProps = sectionProps["categories-1"] || {};
  const footerProps: HomeSectionProps = sectionProps["footer-1"] || {};

  const storeNavigation = Array.isArray(storeData.configuration?.navigation)
    ? (storeData.configuration.navigation as { label: string; href: string }[])
    : [];
  const footerNavLinks =
    Array.isArray(footerProps.navLinks) && footerProps.navLinks.length > 0
      ? footerProps.navLinks
      : storeNavigation.map((item) => ({
          label: item.label,
          url: item.href,
        }));

  const itemsGroupAllProps: HomeSectionProps =
    sectionProps["items-group-all"] || {};
  const itemsGroupFeaturedProps: HomeSectionProps =
    sectionProps["items-group-featured"] || {};
  const itemsGroupRecentProps: HomeSectionProps =
    sectionProps["items-group-recent"] || {};

  const pickGroupImages = (
    props: {
      backgroundImages?: string[];
      backgroundImage?: string;
    },
    fallback: string | null,
  ): string[] => {
    const selected =
      Array.isArray(props?.backgroundImages) && props.backgroundImages.length > 0
        ? props.backgroundImages
        : props?.backgroundImage
          ? [props.backgroundImage]
          : [];
    return selected.length ? selected : fallback ? [fallback] : [];
  };

  const finalHeadline =
    content["hero-1-headline"] || "Elevate Your Lifestyle";
  const finalSubheading =
    content["hero-1-subheading"] ||
    "Experience the perfect blend of style and quality with our curated essentials.";

  // 3. Map the store catalog into UI-ready shapes (fall back to sample catalog
  //    ONLY in owner draft preview when the store has no products/categories yet).
  const rawProducts: UIProduct[] = (catalog?.products ?? []).map(mapProduct);
  const rawCategories = (catalog?.categories ?? []).map(mapCategory);
  const rawFeatured = (catalog?.featuredProducts ?? []).map(mapProduct);
  const rawHotDeals = (catalog?.hotDeals ?? []).map(mapProduct);
  const rawRecent = (catalog?.recentProducts ?? []).map(mapProduct);

  const useSampleProducts = Boolean(isPreview && rawProducts.length === 0);
  const useSampleCategories = Boolean(isPreview && rawCategories.length === 0);

  const products = useSampleProducts ? PREVIEW_SAMPLE_PRODUCTS : rawProducts;
  const categories = useSampleCategories
    ? PREVIEW_SAMPLE_CATEGORIES
    : rawCategories;
  const featured = useSampleProducts
    ? PREVIEW_SAMPLE_PRODUCTS.slice(0, 5)
    : rawFeatured;
  const hotDeals = useSampleProducts ? PREVIEW_SAMPLE_HOT_DEALS : rawHotDeals;
  const recent = useSampleProducts
    ? PREVIEW_SAMPLE_RECENT
    : rawRecent.length > 0
      ? rawRecent
      : rawProducts.slice(0, 5);

  const allItemsCount = products.length;
  const featuredCount = featured.length;
  const recentCount = recent.length;

  // Content-first hydration: saved layout.content is the source of truth for
  // every editable string, with design/catalog-derived values as fallbacks.
  const itemsGroupAllTitle = content["items-group-all-title"] || "All Items";
  const itemsGroupFeaturedTitle = content["items-group-featured-title"] || "Featured";
  const itemsGroupRecentTitle = content["items-group-recent-title"] || "Recent";

  const itemsGroupAllCount = content["items-group-all-count"] || `${allItemsCount} Items Available`;
  const itemsGroupFeaturedCount = content["items-group-featured-count"] || `${featuredCount} Items Available`;
  const itemsGroupRecentCount = content["items-group-recent-count"] || `${recentCount} Items Available`;

  const savedOrder = layout.pageSections?.home;
  const sectionOrder =
    Array.isArray(savedOrder) && savedOrder.length > 0
      ? savedOrder
      : DEFAULT_HOME_SECTIONS;

  const sectionRenderer: Record<string, React.ReactNode> = {
    "hero-1": (
      <HeroUI
        layout={layout}
        storeSlug={storeSlug}
        height={heroProps.height}
        paddingY={heroProps.paddingY}
        headline={finalHeadline}
        subheading={finalSubheading}
        buttonOne={content["hero-1-button-1"] || "Shop Collection"}
        buttonTwo={content["hero-1-button-2"] || "Learn More"}
        backgroundImages={heroProps.backgroundImages}
        backgroundImage={heroProps.backgroundImage}
        backgroundAnimation={heroProps.backgroundAnimation}
        overlayStyle={heroProps.overlayStyle}
        overlayOpacity={heroProps.overlayOpacity}
        position={heroProps.position}
        headingTextColor={textColor["hero-1-headline"]}
        subheadingTextColor={textColor["hero-1-subheading"]}
        headingFontFamily={fontFamily["hero-1-headline"]}
        subheadingFontFamily={fontFamily["hero-1-subheading"]}
        buttonOneTextColor={textColor["hero-1-button-1"]}
        buttonOneFontFamily={fontFamily["hero-1-button-1"]}
        buttonOneBgColor={buttonBackgrounds["hero-1-button-1"]}
        buttonOneBorderWidth={buttonBorderWidths["hero-1-button-1"]}
        buttonOneBorderColor={buttonBorderColors["hero-1-button-1"]}
        buttonOneRadius={buttonRadii["hero-1-button-1"]}
        buttonOneLink={buttonLinks["hero-1-button-1"]}
        buttonTwoTextColor={textColor["hero-1-button-2"]}
        buttonTwoFontFamily={fontFamily["hero-1-button-2"]}
        buttonTwoBgColor={buttonBackgrounds["hero-1-button-2"]}
        buttonTwoBorderWidth={buttonBorderWidths["hero-1-button-2"]}
        buttonTwoBorderColor={buttonBorderColors["hero-1-button-2"]}
        buttonTwoRadius={buttonRadii["hero-1-button-2"]}
        buttonTwoLink={buttonLinks["hero-1-button-2"]}
      />
    ),
    "items-group": (
      <ItemsGroupUI
        layout={layout}
        storeSlug={storeSlug}
        paddingY={itemsGroupProps.paddingY}
        backgroundColor={itemsGroupProps.backgroundColor}
        allItems={{
          ...toBanner(
            itemsGroupAllTitle,
            itemsGroupAllCount,
            products[0]?.image ?? null,
            `/categories`,
          ),
          backgroundImages: pickGroupImages(
            itemsGroupAllProps,
            products[0]?.image ?? null,
          ),
          backgroundAnimation: itemsGroupAllProps.backgroundAnimation,
        }}
        featuredItems={{
          ...toBanner(
            itemsGroupFeaturedTitle,
            itemsGroupFeaturedCount,
            (featured[0]?.image ?? products[0]?.image) || null,
            `/categories/featured`,
          ),
          backgroundImages: pickGroupImages(
            itemsGroupFeaturedProps,
            (featured[0]?.image ?? products[0]?.image) || null,
          ),
          backgroundAnimation: itemsGroupFeaturedProps.backgroundAnimation,
        }}
        recentItems={{
          ...toBanner(
            itemsGroupRecentTitle,
            itemsGroupRecentCount,
            (recent[0]?.image ?? products[0]?.image) || null,
            `/categories/new-arrivals`,
          ),
          backgroundImages: pickGroupImages(
            itemsGroupRecentProps,
            (recent[0]?.image ?? products[0]?.image) || null,
          ),
          backgroundAnimation: itemsGroupRecentProps.backgroundAnimation,
        }}
        titleTextColor={
          textColor["items-group-title"] || textColor["items-group-all-title"]
        }
        titleFontFamily={
          fontFamily["items-group-title"] || fontFamily["items-group-all-title"]
        }
        countTextColor={
          textColor["items-group-count"] || textColor["items-group-all-count"]
        }
        countFontFamily={
          fontFamily["items-group-count"] || fontFamily["items-group-all-count"]
        }
        accentColor={primaryColor}
      />
    ),
    "featured-1": (featuredCount > 0 || allItemsCount > 0) && (
      <>
        <FeaturedUI
          layout={layout}
          title={content["featured-1-title"]}
          products={featured.length ? featured : products}
          categories={categories}
          storeSlug={storeSlug}
          columns={featuredProps.columns}
          paddingY={featuredProps.paddingY}
          showCategoryFilter={featuredProps.showCategoryFilter}
          backgroundColor={featuredProps.backgroundColor}
          titleFontFamily={fontFamily["featured-1-title"]}
          accentColor={primaryColor}
        />
        {featuredProps.showHotDeals !== false && hotDeals.length > 0 && (
          <ProductGridUI
            layout={layout}
            titleNodeId="featured-1-hot-deals-title"
            title={content["featured-1-hot-deals-title"] || "Hot Deals"}
            products={hotDeals}
            storeSlug={storeSlug}
            columns={featuredProps.columns}
            paddingY={featuredProps.paddingY}
            backgroundColor={featuredProps.backgroundColor}
            accentColor={primaryColor}
            emptyText="No hot deals available right now."
          />
        )}
      </>
    ),
    "categories-1": categories.length > 0 && (
      <>
        <CategoriesUI
          layout={layout}
          storeSlug={storeSlug}
          title={content["categories-1-title"]}
          categories={categories}
          paddingY={categoriesProps.paddingY}
          backgroundColor={categoriesProps.backgroundColor}
          titleFontFamily={fontFamily["categories-1-title"]}
          itemTextColor={textColor["categories-1-items"]}
          itemFontFamily={fontFamily["categories-1-items"]}
          accentColor={primaryColor}
        />
        {categoriesProps.showRecentlyAdded !== false && recentCount > 0 && (
          <ProductGridUI
            layout={layout}
            titleNodeId="categories-1-recent-title"
            title={content["categories-1-recent-title"] || "Recently Added"}
            products={recent}
            storeSlug={storeSlug}
            columns={categoriesProps.columns}
            paddingY={categoriesProps.paddingY}
            backgroundColor={categoriesProps.backgroundColor}
            accentColor={primaryColor}
            emptyText="No recently added products yet."
          />
        )}
      </>
    ),
    "footer-1": (
      <FooterUI
        layout={layout}
        storeSlug={storeSlug}
        footerProps={footerProps}
        socialLinks={
          storeData.socialLinks &&
          typeof storeData.socialLinks === "object" &&
          !Array.isArray(storeData.socialLinks)
            ? (storeData.socialLinks as Record<string, string>)
            : undefined
        }
        brandName={storeData.store_name || "MyBrand_"}
        description={
          storeData.description ||
          "Crafting premium digital experiences and curated lifestyle essentials for the modern explorer."
        }
        email={storeData.contactEmail ?? ""}
        phone={storeData.phone ?? ""}
        address={typeof storeData.address === "string" ? storeData.address : ""}
        navLinks={footerNavLinks}
        backgroundColor={footerProps.backgroundColor}
        borderColor={footerProps.borderColor}
        brandNameColor={textColor["footer-1-brand"]}
        brandNameFontFamily={fontFamily["footer-1-brand"]}
        headingColor={textColor["footer-1-heading"]}
        headingFontFamily={fontFamily["footer-1-heading"]}
        textColor={textColor["footer-1-text"]}
        textFontFamily={fontFamily["footer-1-text"]}
        accentColor={primaryColor}
      />
    ),
  };

  return (
    <div
      style={
        {
          "--font-body": bodyFont,
          "--font-heading": headingFont,
          "--primary-color": primaryColor,
        } as React.CSSProperties
      }
    >
      <main>
        {sectionOrder.map(
          (sectionId) =>
            !sectionProps[sectionId]?.hidden &&
            sectionRenderer[sectionId] && (
              <div key={sectionId} className="w-full @container">
                {sectionRenderer[sectionId]}
              </div>
            ),
        )}
      </main>
    </div>
  );
}