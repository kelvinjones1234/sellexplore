import React from "react";
import HeroUI from "../sections/HeroUI";
import ItemsGroupUI from "../sections/ItemsGroupUI";
import FeaturedUI from "../sections/FeaturedUI";
import CategoriesUI from "../sections/CategoriesUI";
import FooterUI from "../sections/FooterUI";
import ProductGridUI from "../sections/ProductGridUI";
import {
  mapCategory,
  mapProduct,
  toBanner,
  UIProduct,
} from "../../shared/catalog";
import type { StoreCatalogData } from "@/src/actions/storeCatalog.actions";
import { DEFAULT_HOME_SECTIONS } from "../../config";

interface HomeUIProps {
  storeData: any;
  customLayout?: any;
  catalog?: StoreCatalogData | null;
  storeSlug?: string;
}

export default function HomeUI({
  storeData,
  customLayout,
  catalog,
  storeSlug = storeData?.slug || "store",
}: HomeUIProps) {
  // 1. Extract Global Store Configurations (fonts/colors live inside globalTemplate JSON)
  const globalTemplate = (storeData.configuration?.globalTemplate as any) || {};
  const bodyFont = globalTemplate.bodyFont || "inherit";
  const headingFont = globalTemplate.headingFont || "inherit";
  const primaryColor = globalTemplate.primaryColor || "#f97316";

  // 2. Extract layout and sections (already resolved for us in page.tsx)
  const layout = customLayout || {};
  const content = layout.content || {};
  const sectionProps = layout.sectionProps || {};
  
  const textColor = layout.textColor || {};
  const fontFamily = layout.fontFamily || {};
  const buttonBackgrounds = layout.buttonBackgrounds || {};
  const buttonBorderWidths = layout.buttonBorderWidths || {};
  const buttonBorderColors = layout.buttonBorderColors || {};
  const buttonRadii = layout.buttonRadii || {};
  const buttonLinks = layout.buttonLinks || {};

  const heroProps = sectionProps["hero-1"] || {};
  const footerProps = sectionProps["footer-1"] || {};

  const storeNavigation = storeData.configuration?.navigation || [];
  const footerNavLinks =
    Array.isArray(footerProps.navLinks) && footerProps.navLinks.length > 0
      ? footerProps.navLinks
      : storeNavigation.map((item: { label: string; href: string }) => ({
          label: item.label,
          url: item.href,
        }));

  const itemsGroupAllProps = sectionProps["items-group-all"] || {};
  const itemsGroupFeaturedProps = sectionProps["items-group-featured"] || {};
  const itemsGroupRecentProps = sectionProps["items-group-recent"] || {};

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

  // 3. Map the store catalog into UI-ready shapes (empty-safe fallbacks).
  const products: UIProduct[] = (catalog?.products ?? []).map(mapProduct);
  const categories = (catalog?.categories ?? []).map(mapCategory);
  const featured = (catalog?.featuredProducts ?? []).map(mapProduct);
  const hotDeals = (catalog?.hotDeals ?? []).map(mapProduct);
  const recent = (catalog?.recentProducts ?? []).map(mapProduct);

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
        headline={finalHeadline}
        subheading={finalSubheading}
        buttonOne={content["hero-1-button-1"] || "Shop Collection"}
        buttonTwo={content["hero-1-button-2"] || "Learn More"}
        backgroundImages={heroProps.backgroundImages}
        backgroundImage={heroProps.backgroundImage}
        overlayStyle={heroProps.overlayStyle}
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
        allItems={{
          ...toBanner(
            itemsGroupAllTitle,
            itemsGroupAllCount,
            products[0]?.image ?? null,
            `/`,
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
            `/`,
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
            `/`,
          ),
          backgroundImages: pickGroupImages(
            itemsGroupRecentProps,
            (recent[0]?.image ?? products[0]?.image) || null,
          ),
          backgroundAnimation: itemsGroupRecentProps.backgroundAnimation,
        }}
        titleTextColor={textColor["items-group-title"] || textColor["items-group-all-title"]}
        titleFontFamily={fontFamily["items-group-title"] || fontFamily["items-group-all-title"]}
        countTextColor={textColor["items-group-count"] || textColor["items-group-all-count"]}
        countFontFamily={fontFamily["items-group-count"] || fontFamily["items-group-all-count"]}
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
          titleTextColor={textColor["featured-1-title"]}
          titleFontFamily={fontFamily["featured-1-title"]}
          accentColor={primaryColor}
        />
        {hotDeals.length > 0 && (
          <ProductGridUI
            title="Hot Deals"
            products={hotDeals}
            storeSlug={storeSlug}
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
          title={content["categories-1-title"]}
          categories={categories}
          titleTextColor={textColor["categories-1-title"]}
          titleFontFamily={fontFamily["categories-1-title"]}
          itemTextColor={textColor["categories-1-items"]}
          itemFontFamily={fontFamily["categories-1-items"]}
          accentColor={primaryColor}
        />
        {recentCount > 0 && (
          <ProductGridUI
            title="Recently Added"
            products={recent}
            storeSlug={storeSlug}
            accentColor={primaryColor}
            emptyText="No recently added products yet."
          />
        )}
      </>
    ),
    "footer-1": (
      <FooterUI
        layout={layout}
        brandName={content["footer-1-brand"] || storeData.store_name}
        description={content["footer-1-desc"]}
        email={content["footer-1-email"]}
        phone={content["footer-1-phone"]}
        address={content["footer-1-address"]}
        navLinks={footerNavLinks}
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