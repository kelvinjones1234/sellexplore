"use client";

import React from "react";
import Link from "next/link";
import {
  InstagramIcon,
  LinkedinIcon,
  TwitterIcon,
} from "@/src/components/icons";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasIcon,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { sanitizeStorefrontUrl } from "@/src/templates/os2-normalizer";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

const DEFAULT_LINKS = [
  { label: "Home", href: "/" },
  { label: "Categories", href: "/categories" },
  { label: "About", href: "/about" },
];

export function FooterSection({
  sectionId,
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
  const showContact = settings.showContact !== false;
  const showSocials = settings.showSocials !== false;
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
  const socialLinks =
    storeData.socialLinks &&
    typeof storeData.socialLinks === "object" &&
    !Array.isArray(storeData.socialLinks)
      ? (storeData.socialLinks as Record<string, string>)
      : undefined;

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
      className="w-full py-12 px-4 mt-12 transition-colors duration-200"
      style={
        {
          fontFamily: "var(--font-body, inherit)",
          backgroundColor: bgColor,
          borderTop: `1px solid ${borderColor}`,
          "--footer-accent": "var(--color-brand-primary, #f97316)",
        } as React.CSSProperties
      }
    >
      <div className="max-w-[1200px] mx-auto">
        <div className="grid grid-cols-1 @md:grid-cols-2 @lg:grid-cols-4 gap-8 mb-12">
          {/* Column 1: Brand Info */}
          <div className="flex flex-col gap-4 min-w-0">
            <OS2CanvasText
              id={brandId}
              canvas={canvas}
              as="h3"
              defaultText={brandName}
              className="text-xl font-semibold text-[var(--brand-text,#1f2937)] block break-words"
              style={{
                color: "var(--brand-text, #1f2937)",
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
              className="text-sm text-[var(--color-text-secondary,#4b5563)] leading-relaxed block break-words"
              style={{
                color: "var(--color-text-secondary, #4b5563)",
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
              defaultText="Navigation"
              className="font-semibold text-[var(--brand-text,#1f2937)] block"
              style={{
                color: "var(--brand-text, #1f2937)",
                fontFamily: "var(--font-heading, inherit)",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={80}
              maxWidth={260}
            />
            <ul className="flex flex-col gap-2 text-sm text-[var(--color-text-secondary,#4b5563)]">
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
                defaultText="Contact"
                className="font-semibold text-[var(--brand-text,#1f2937)] block"
                style={{
                  color: "var(--brand-text, #1f2937)",
                  fontFamily: "var(--font-heading, inherit)",
                }}
                defaults={{ fontWeight: "600" }}
                resizable={true}
                minWidth={80}
                maxWidth={260}
              />
              <ul className="flex flex-col gap-3 text-sm text-[var(--color-text-secondary,#4b5563)]">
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
                        className="text-sm text-[var(--color-text-secondary,#4b5563)] block min-w-0 flex-1 break-words"
                        style={{
                          color: "var(--color-text-secondary, #4b5563)",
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
            className="text-xs text-[var(--color-text-muted,#9ca3af)] block break-words max-w-full"
            style={{
              color: "var(--color-text-muted, #9ca3af)",
              fontFamily: "var(--font-body, inherit)",
            }}
            defaults={{ fontWeight: "normal" }}
            resizable={true}
            minWidth={140}
            maxWidth={560}
          />

          {showSocials && (
            <div className="flex items-center gap-4 text-[var(--color-text-secondary,#4b5563)]">
              {isDesignMode ? (
                <>
                  <InstagramIcon className="cursor-default w-[18px] h-[18px]" />
                  <TwitterIcon className="cursor-default w-[18px] h-[18px]" />
                  <LinkedinIcon className="cursor-default w-[18px] h-[18px]" />
                </>
              ) : (
                [
                  {
                    key: "instagram",
                    href: socialLinks?.instagram,
                    Icon: InstagramIcon,
                    label: "Instagram",
                  },
                  {
                    key: "twitter",
                    href: socialLinks?.twitter,
                    Icon: TwitterIcon,
                    label: "Twitter",
                  },
                  {
                    key: "linkedin",
                    href: socialLinks?.linkedin,
                    Icon: LinkedinIcon,
                    label: "LinkedIn",
                  },
                ].map(({ key, href, Icon, label }) => {
                  const safeHref = sanitizeStorefrontUrl(href, "");
                  return safeHref ? (
                    <a
                      key={key}
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      className="hover:text-[var(--footer-accent)] transition-colors"
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </a>
                  ) : (
                    <Icon
                      key={key}
                      className="hover:text-[var(--footer-accent)] transition-colors w-[18px] h-[18px]"
                    />
                  );
                })
              )}
            </div>
          )}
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
