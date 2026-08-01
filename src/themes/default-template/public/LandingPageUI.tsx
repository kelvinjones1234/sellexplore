// ./themes/default-template/public/LandingPageUI.tsx

import React from "react";
import HeroUI from "./HeroUI";
import ItemsGroupUI from "./ItemsGroupUI";
import FeaturedUI from "./FeaturedUI";
import CategoriesUI from "./CategoriesUI";
import FooterUI from "./FooterUI";

interface LandingPageUIProps {
  // Note: Your interface name might be slightly different
  storeData: any;
  customLayout?: any; // <-- Add this line!
}

export default function LandingPageUI({
  storeData,
  customLayout,
}: LandingPageUIProps) {
  // 1. Extract Global Store Configurations (fonts/colors live inside globalTheme JSON)
  const globalTheme = (storeData.configuration?.globalTheme as any) || {};

  const bodyFont = globalTheme.bodyFont || "inherit";
  const headingFont = globalTheme.headingFont || "inherit";
  const primaryColor = globalTheme.primaryColor || "#3b82f6";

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
  const itemsGroupProps = sectionProps["items-group-all"] || {};
  const footerProps = sectionProps["footer-1"] || {};
  const featuredProps = sectionProps["featured-1"] || {};

  const finalHeadline = content["hero-1-headline"] || storeData.store_name;
  const finalSubheading = content["hero-1-subheading"] || storeData.description;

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

        <ItemsGroupUI
          allItems={itemsGroupProps.allItems}
          featuredItems={itemsGroupProps.featuredItems}
          recentItems={itemsGroupProps.recentItems}
          titleTextColor={textColor["items-group-title"]}
          titleFontFamily={fontFamily["items-group-title"]}
          titleFormats={textFormats["items-group-title"]}
          countTextColor={textColor["items-group-count"]}
          countFontFamily={fontFamily["items-group-count"]}
          countFormats={textFormats["items-group-count"]}
          accentColor={primaryColor}
        />

        <FeaturedUI
          title={content["featured-1-title"]}
          products={featuredProps.products}
          titleTextColor={textColor["featured-1-title"]}
          titleFontFamily={fontFamily["featured-1-title"]}
          titleFormats={textFormats["featured-1-title"]}
          priceTextColor={textColor["featured-1-price"]}
          priceFontFamily={fontFamily["featured-1-price"]}
          priceFormats={textFormats["featured-1-price"]}
          accentColor={primaryColor}
        />

        <CategoriesUI
          title={content["categories-1-title"]}
          titleTextColor={textColor["categories-1-title"]}
          titleFontFamily={fontFamily["categories-1-title"]}
          titleFormats={textFormats["categories-1-title"]}
          itemTextColor={textColor["categories-1-items"]}
          itemFontFamily={fontFamily["categories-1-items"]}
          itemFormats={textFormats["categories-1-items"]}
          accentColor={primaryColor}
        />

        <FooterUI
          brandName={content["footer-1-brand"] || storeData.store_name}
          description={content["footer-1-desc"]}
          email={content["footer-1-email"]}
          phone={content["footer-1-phone"]}
          address={content["footer-1-address"]}
          navLinks={footerProps.navLinks}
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
      </main>
    </div>
  );
}