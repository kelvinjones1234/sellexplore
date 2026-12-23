"use client";

import React from "react";
import Link from "next/link";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import { MobileLayoutStyles, paddingYClass } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasIcon,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import { StorefrontSocialLinks } from "@/src/storefront-core/os2/social-links";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

const DEFAULT_LINKS = [
  { label: "Home", href: "/" },
  { label: "Categories", href: "/categories" },
  { label: "About", href: "/about" },
];

export function FooterSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  navigation,
  isDesignMode,
}: OS2SectionRenderProps) {
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const currentYear = new Date().getFullYear();

  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";
  const borderColor =
    typeof settings.borderColor === "string" && settings.borderColor
      ? settings.borderColor
      : "var(--brand-border, #e5e7eb)";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--brand-text, #1f2937)";
  const secondaryTextColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--color-text-secondary, #4b5563)";
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const showLogo = settings.showLogo === true;
  const logoHeight =
    typeof settings.logoHeight === "number" && Number.isFinite(settings.logoHeight)
      ? Math.min(56, Math.max(24, settings.logoHeight))
      : 36;
  const storeLogo =
    typeof storeData.logo === "string" && storeData.logo.trim()
      ? storeData.logo.trim()
      : RIFF_BRAND_ASSETS.logoOrangeSvg;
  const footerLogo =
    typeof settings.logoUrl === "string" && settings.logoUrl.trim()
      ? settings.logoUrl.trim()
      : storeLogo;
  const showContact = settings.showContact !== false;
  const navHeadingDefault =
    typeof settings.navHeading === "string" && settings.navHeading.trim()
      ? settings.navHeading.trim()
      : "Navigation";
  const contactHeadingDefault =
    typeof settings.contactHeading === "string" && settings.contactHeading.trim()
      ? settings.contactHeading.trim()
      : "Contact";
  const customCopyright =
    typeof settings.copyrightText === "string"
      ? settings.copyrightText.trim()
      : "";

  const brandName = storeData.store_name || "My Store";
  const description =
    storeData.description ||
    "Crafting thoughtful products and everyday essentials for the modern shopper.";
  const email = storeData.contactEmail || "";
  const phone = storeData.phone || "";
  const address = typeof storeData.address === "string" ? storeData.address : "";

  const navItems = navigation.length > 0 ? navigation : DEFAULT_LINKS;

  const cleanBrandName = brandName.replace("_", "");
  const defaultCopyright = `© ${currentYear} ${cleanBrandName}. ${
    customCopyright || "All rights reserved."
  }`;

  const brandId = `${sectionId}-brand`;
  const descId = `${sectionId}-desc`;
  const navHeadingId = `${sectionId}-nav-heading`;
  const contactHeadingId = `${sectionId}-contact-heading`;
  const emailId = `${sectionId}-email`;
  const emailIconId = `${sectionId}-email-icon`;
  const phoneId = `${sectionId}-phone`;
  const phoneIconId = `${sectionId}-phone-icon`;
  const addressId = `${sectionId}-address`;
  const addressIconId = `${sectionId}-address-icon`;
  const copyrightId = `${sectionId}-copyright`;

  const contactItems = [
    {
      iconId: emailIconId,
      defaultIcon: "mail",
      iconLabel: "Email Icon",
      textId: emailId,
      defaultText: email || "hello@yourstore.com",
    },
    {
      iconId: phoneIconId,
      defaultIcon: "phone",
      iconLabel: "Phone Icon",
      textId: phoneId,
      defaultText: phone || "+234 800 000 0000",
    },
    {
      iconId: addressIconId,
      defaultIcon: "map-pin",
      iconLabel: "Location Icon",
      textId: addressId,
      defaultText: address || "Your store address",
    },
  ];

  const layout = canvasToLayoutShape(canvas);

  return (
    <footer
      className={`w-full px-4 mt-12 transition-colors duration-200 ${paddingYClass(paddingY)}`}
      style={
        {
          fontFamily: "var(--font-body, inherit)",
          backgroundColor: bgColor,
          color: textColor,
          borderTop: `1px solid ${borderColor}`,
          "--footer-accent": "var(--color-brand-primary, #f97316)",
        } as React.CSSProperties
      }
    >
      <div className="max-w-[var(--os2-container-max,1200px)] mx-auto">
        <div
          className={`grid grid-cols-1 @md:grid-cols-2 ${
            showContact ? "@lg:grid-cols-3" : "@lg:grid-cols-2"
          } gap-8 mb-12`}
        >
          {/* Column 1: Brand Info */}
          <div className="flex flex-col gap-4 min-w-0 items-start">
            {showLogo && footerLogo ? (
              <OS2EditableImage
                variant="logo"
                scope={scope}
                sectionId={sectionId}
                settingKey="logoUrl"
                label="Footer Logo"
                fallbackUrl={storeLogo}
                src={footerLogo}
                alt={`${brandName} Logo`}
                imgClassName="w-auto object-contain shrink-0"
                imgStyle={{ height: `${logoHeight}px` }}
              />
            ) : null}
            <OS2CanvasText
              id={brandId}
              canvas={canvas}
              as="h3"
              defaultText={brandName}
              className="text-xl font-semibold block break-words"
              style={{
                color: textColor,
                fontFamily: "var(--font-heading, inherit)",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={100}
              maxWidth={360}
            />
            <OS2CanvasText
              id={descId}
              canvas={canvas}
              as="p"
              defaultText={description}
              className="text-sm leading-relaxed block break-words opacity-85"
              style={{
                color: secondaryTextColor,
                fontFamily: "var(--font-body, inherit)",
              }}
              defaults={{ fontWeight: "normal" }}
              resizable={true}
              minWidth={140}
              maxWidth={420}
            />
          </div>

          {/* Column 2: Quick Links */}
          <div className="flex flex-col gap-4 min-w-0">
            <OS2CanvasText
              id={navHeadingId}
              canvas={canvas}
              as="h4"
              defaultText={navHeadingDefault}
              className="font-semibold block"
              style={{
                color: textColor,
                fontFamily: "var(--font-heading, inherit)",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={80}
              maxWidth={260}
            />
            <ul
              className="flex flex-col gap-2 text-sm opacity-85"
              style={{ color: secondaryTextColor }}
            >
              {navItems.map((item, idx) =>
                isDesignMode ? (
                  <li key={`${item.href}-${idx}`} className="cursor-default select-none break-words">
                    {item.label}
                  </li>
                ) : (
                  <li key={`${item.href}-${idx}`}>
                    <Link
                      href={resolveStoreHref(item.href)}
                      className="hover:text-[var(--footer-accent)] transition-colors break-words"
                    >
                      {item.label}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </div>

          {/* Column 3: Contact Details */}
          {showContact && (
            <div className="flex flex-col gap-4 min-w-0">
              <OS2CanvasText
                id={contactHeadingId}
                canvas={canvas}
                as="h4"
                defaultText={contactHeadingDefault}
                className="font-semibold block"
                style={{
                  color: textColor,
                  fontFamily: "var(--font-heading, inherit)",
                }}
                defaults={{ fontWeight: "600" }}
                resizable={true}
                minWidth={80}
                maxWidth={260}
              />
              <ul
                className="flex flex-col gap-3 text-sm opacity-85"
                style={{ color: secondaryTextColor }}
              >
                {contactItems.map((item) => {
                  const isHidden = Boolean(layout?.isHidden?.[item.textId]);
                  if (!isDesignMode && isHidden) {
                    return null;
                  }
                  return (
                    <li key={item.textId} className="flex items-center gap-2 min-w-0">
                      <OS2CanvasIcon
                        id={item.iconId}
                        canvas={canvas}
                        defaultIcon={item.defaultIcon}
                        label={item.iconLabel}
                        defaultSize={16}
                        defaultPadding={0}
                        minWidth={12}
                        maxWidth={64}
                      />
                      <OS2CanvasText
                        id={item.textId}
                        canvas={canvas}
                        as="span"
                        defaultText={item.defaultText}
                        display="block"
                        wrapperClassName="min-w-0 flex-1"
                        className="text-sm block min-w-0 flex-1 break-words"
                        style={{
                          color: secondaryTextColor,
                          fontFamily: "var(--font-body, inherit)",
                        }}
                        defaults={{ fontWeight: "normal" }}
                        resizable={true}
                        minWidth={80}
                        maxWidth={320}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Bottom Bar */}
        <div
          className="flex flex-col @sm:flex-row justify-between items-center pt-8 gap-4"
          style={{ borderTop: `1px solid ${borderColor}` }}
        >
          <OS2CanvasText
            id={copyrightId}
            canvas={canvas}
            as="p"
            defaultText={defaultCopyright}
            display="inline-block"
            className="text-xs block break-words max-w-full opacity-70"
            style={{
              color: secondaryTextColor,
              fontFamily: "var(--font-body, inherit)",
            }}
            defaults={{ fontWeight: "normal" }}
            resizable={true}
            minWidth={140}
            maxWidth={560}
          />

          <StorefrontSocialLinks
            settings={settings}
            storeData={storeData}
            isDesignMode={isDesignMode}
            className="flex items-center gap-1"
            linkClassName="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full hover:text-[var(--footer-accent)] active:scale-[0.96] transition-[color,transform] duration-150"
            iconClassName="w-[18px] h-[18px]"
          />
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[
            brandId,
            descId,
            navHeadingId,
            contactHeadingId,
            emailId,
            phoneId,
            addressId,
            copyrightId,
            emailIconId,
            phoneIconId,
            addressIconId,
          ]}
        />
      )}
    </footer>
  );
}
