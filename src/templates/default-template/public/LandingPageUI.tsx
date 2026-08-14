// ./templates/default-template/public/LandingPageUI.tsx

import React from "react";
import HeroUI from "./HeroUI";
import ItemsGroupUI from "./ItemsGroupUI";
import FeaturedUI from "./FeaturedUI";
import CategoriesUI from "./CategoriesUI";
import FooterUI from "./FooterUI";
import ProductGridUI from "./ProductGridUI";
import {
  mapCategory,
  mapProduct,
  toBanner,
  UIProduct,
} from "./catalog";
import type { StoreCatalogData } from "@/src/actions/storeCatalog.actions";
import { DEFAULT_HOME_SECTIONS } from "@/src/templates/default-template/sections";

interface LandingPageUIProps {
  storeData: any;
  customLayout?: any;
  catalog?: StoreCatalogData | null;
  storeSlug?: string;
}

export default function LandingPageUI({
  storeData,
  customLayout,
  catalog,
  storeSlug = storeData?.slug || "store",
}: LandingPageUIProps) {
  // 1. Extract Global Store Configurations (fonts/colors live inside globalTemplate JSON)
  const globalTemplate = (storeData.configuration?.globalTemplate as any) || {};

  const bodyFont = globalTemplate.bodyFont || "inherit";
  const headingFont = globalTemplate.headingFont || "inherit";
  const primaryColor = globalTemplate.primaryColor || "#3b82f6";

  // 2. Extract layout and sections (already resolved for us in page.tsx)
  const layout = customLayout || {};

  const content = layout.content || {};
  const sectionProps = layout.sectionProps || {};

  const textColor = layout.textColor || {};
  const fontFamily = layout.fontFamily || {};
  const textFormats = layout.textFormats || {};
  const buttonBackgrounds = layout.buttonBackgrounds || {};
  const buttonBorderWidths = layout.buttonBorderWidths || {};

  const heroProps = sectionProps["hero-1"] || {};
  const footerProps = sectionProps["footer-1"] || {};

  // Footer links: prefer per-page custom links, else fall back to the
  // store-wide navigation saved from the builder.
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

  // Extract images the seller selected for a section in the builder canvas,
  // falling back to the catalog's first product image.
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

  const finalHeadline = content["hero-1-headline"] || storeData.store_name;
  const finalSubheading = content["hero-1-subheading"] || storeData.description;

  // 3. Map the store catalog into UI-ready shapes (empty-safe fallbacks).
  const products: UIProduct[] = (catalog?.products ?? []).map(mapProduct);
  const categories = (catalog?.categories ?? []).map(mapCategory);
  const featured = (catalog?.featuredProducts ?? []).map(mapProduct);
  const hotDeals = (catalog?.hotDeals ?? []).map(mapProduct);
  const recent = (catalog?.recentProducts ?? []).map(mapProduct);

  const allItemsCount = products.length;
  const featuredCount = featured.length;
  const recentCount = recent.length;

  // Sections render in the order the seller saved in the builder. For stores
  // that never customized section order, fall back to the template default.
  const savedOrder = layout.pageSections?.home;
  const sectionOrder =
    Array.isArray(savedOrder) && savedOrder.length > 0
      ? savedOrder
      : DEFAULT_HOME_SECTIONS;

  const sectionRenderer: Record<string, React.ReactNode> = {
    "hero-1": (
      <HeroUI
        headline={finalHeadline}
        subheading={finalSubheading}
        buttonOne={content["hero-1-button-1"] || "Shop Now"}
        buttonTwo={content["hero-1-button-2"] || "Learn More"}
        backgroundImages={heroProps.backgroundImages}
        backgroundImage={heroProps.backgroundImage}
        overlayStyle={heroProps.overlayStyle}
        position={heroProps.position}
        headingTextColor={textColor["hero-1-headline"]}
        subheadingTextColor={textColor["hero-1-subheading"]}
        headingFontFamily={fontFamily["hero-1-headline"]}
        headingFormats={textFormats["hero-1-headline"]}
        subheadingFontFamily={fontFamily["hero-1-subheading"]}
        subheadingFormats={textFormats["hero-1-subheading"]}
        buttonOneTextColor={textColor["hero-1-button-1"]}
        buttonOneFontFamily={fontFamily["hero-1-button-1"]}
        buttonOneFormats={textFormats["hero-1-button-1"]}
        buttonOneBgColor={buttonBackgrounds["hero-1-button-1"]}
        buttonOneBorderWidth={buttonBorderWidths["hero-1-button-1"]}
        buttonTwoTextColor={textColor["hero-1-button-2"]}
        buttonTwoFontFamily={fontFamily["hero-1-button-2"]}
        buttonTwoFormats={textFormats["hero-1-button-2"]}
        buttonTwoBgColor={buttonBackgrounds["hero-1-button-2"]}
        buttonTwoBorderWidth={buttonBorderWidths["hero-1-button-2"]}
      />
    ),
    "items-group": (
      <ItemsGroupUI
        allItems={{
          ...toBanner(
            "All Items",
            allItemsCount,
            products[0]?.image ?? null,
            `/${storeSlug}`,
          ),
          backgroundImages: pickGroupImages(
            itemsGroupAllProps,
            products[0]?.image ?? null,
          ),
          backgroundAnimation: itemsGroupAllProps.backgroundAnimation,
        }}
        featuredItems={{
          ...toBanner(
            "Featured",
            featuredCount,
            (featured[0]?.image ?? products[0]?.image) || null,
            `/${storeSlug}`,
          ),
          backgroundImages: pickGroupImages(
            itemsGroupFeaturedProps,
            (featured[0]?.image ?? products[0]?.image) || null,
          ),
          backgroundAnimation: itemsGroupFeaturedProps.backgroundAnimation,
        }}
        recentItems={{
          ...toBanner(
            "Recent",
            recentCount,
            (recent[0]?.image ?? products[0]?.image) || null,
            `/${storeSlug}`,
          ),
          backgroundImages: pickGroupImages(
            itemsGroupRecentProps,
            (recent[0]?.image ?? products[0]?.image) || null,
          ),
          backgroundAnimation: itemsGroupRecentProps.backgroundAnimation,
        }}
        titleTextColor={textColor["items-group-title"]}
        titleFontFamily={fontFamily["items-group-title"]}
        titleFormats={textFormats["items-group-title"]}
        countTextColor={textColor["items-group-count"]}
        countFontFamily={fontFamily["items-group-count"]}
        countFormats={textFormats["items-group-count"]}
        accentColor={primaryColor}
      />
    ),
    "featured-1": (featuredCount > 0 || allItemsCount > 0) && (
      <>
        <FeaturedUI
          title={content["featured-1-title"]}
          products={featured.length ? featured : products}
          categories={categories}
          storeSlug={storeSlug}
          titleTextColor={textColor["featured-1-title"]}
          titleFontFamily={fontFamily["featured-1-title"]}
          titleFormats={textFormats["featured-1-title"]}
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
          title={content["categories-1-title"]}
          categories={categories}
          titleTextColor={textColor["categories-1-title"]}
          titleFontFamily={fontFamily["categories-1-title"]}
          titleFormats={textFormats["categories-1-title"]}
          itemTextColor={textColor["categories-1-items"]}
          itemFontFamily={fontFamily["categories-1-items"]}
          itemFormats={textFormats["categories-1-items"]}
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
        brandName={content["footer-1-brand"] || storeData.store_name}
        description={content["footer-1-desc"]}
        email={content["footer-1-email"]}
        phone={content["footer-1-phone"]}
        address={content["footer-1-address"]}
        navLinks={footerNavLinks}
        brandNameColor={textColor["footer-1-brand"]}
        brandNameFontFamily={fontFamily["footer-1-brand"]}
        brandNameFormats={textFormats["footer-1-brand"]}
        headingColor={textColor["footer-1-heading"]}
        headingFontFamily={fontFamily["footer-1-heading"]}
        headingFormats={textFormats["footer-1-heading"]}
        textColor={textColor["footer-1-text"]}
        textFontFamily={fontFamily["footer-1-text"]}
        textFormats={textFormats["footer-1-text"]}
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
              <React.Fragment key={sectionId}>
                {sectionRenderer[sectionId]}
              </React.Fragment>
            ),
        )}
      </main>
    </div>
  );
}