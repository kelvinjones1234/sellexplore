"use client";

import React from "react";
import {
  InstagramIcon,
  LinkedinIcon,
  TwitterIcon,
} from "@/src/components/icons";
import Link from "next/link";
import {
  resolveSpatialStyles,
  resolveTextStyles,
  MobileLayoutStyles,
} from "@/src/storefront-core/layout-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import { StorefrontIcon } from "@/src/storefront-core/storefront-icon";
import { useScaledTextStyle } from "@/src/storefront-core/use-scaled-text-style";

/* =======================
   TYPES & DEFAULT PROPS
======================= */
export interface FooterLink {
  label: string;
  url: string;
}

export interface FooterUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layout?: any;
  storeSlug?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  footerProps?: Record<string, any>;
  socialLinks?: Record<string, string>;
  // Content Props
  brandName?: string;
  description?: string;
  navLinks?: FooterLink[];
  email?: string;
  phone?: string;
  address?: string;

  // Customization Props
  brandNameColor?: string;
  brandNameFontFamily?: string;

  headingColor?: string;
  headingFontFamily?: string;

  textColor?: string;
  textFontFamily?: string;

  backgroundColor?: string;
  borderColor?: string;
  accentColor?: string;
}

// Default Mock Data
const DEFAULT_LINKS: FooterLink[] = [
  { label: "Shop All", url: "/categories" },
  { label: "Featured", url: "/categories/featured" },
  { label: "Recent Arrivals", url: "/categories/new-arrivals" },
  { label: "About", url: "/about" },
];

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function FooterUI({
  layout,
  storeSlug,
  footerProps,
  socialLinks,
  brandName = "MyBrand_",
  description = "Crafting premium digital experiences and curated lifestyle essentials for the modern explorer.",
  navLinks = DEFAULT_LINKS,
  email = "hello@mybrand.com",
  phone = "+234 800 000 0000",
  address = "Lagos, Nigeria",

  brandNameColor,
  brandNameFontFamily,

  headingColor,
  headingFontFamily,

  textColor,
  textFontFamily,

  backgroundColor,
  borderColor,
  accentColor,
}: FooterUIProps) {
  const currentYear = new Date().getFullYear();
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const secProps = footerProps || layout?.sectionProps?.["footer-1"] || {};
  const resolvedBg = backgroundColor || secProps.backgroundColor || "#ffffff";
  const resolvedBorder = borderColor || secProps.borderColor || "#e5e7eb";
  const showContact = secProps.showContact !== false;
  const showSocials = secProps.showSocials !== false;
  const customCopyright =
    typeof secProps.copyrightText === "string"
      ? secProps.copyrightText.trim()
      : "";

  // Shared text styling object for reuse (content is passed as props, so this
  // applies the saved text styles from the layout to the footer text nodes).
  const textStyles = {
    color: textColor || "#6b7280", // Default text-secondary equivalent
    fontFamily: textFontFamily || "var(--font-body, inherit)",
    ...resolveTextStyles(layout, "footer-1-text", undefined, {
      fontWeight: "normal",
    }),
  };

  const { ref: brandRef, style: brandStyle } = useScaledTextStyle(
    layout,
    "footer-1-brand",
    {
      color: brandNameColor || "#111827", // text-primary equivalent
      fontFamily: brandNameFontFamily || "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, "footer-1-brand", undefined, {
        fontWeight: "700",
      }),
      ...resolveSpatialStyles(layout, "footer-1-brand"),
    },
  );
  const { ref: descRef, style: descStyle } = useScaledTextStyle(
    layout,
    "footer-1-desc",
    {
      ...textStyles,
      ...resolveSpatialStyles(layout, "footer-1-desc"),
    },
  );

  return (
    <footer
      className="w-full py-12 px-4 mt-12 transition-colors duration-300"
      style={
        {
          backgroundColor: resolvedBg,
          borderTop: `1px solid ${resolvedBorder}`,
          fontFamily: "var(--font-body, inherit)",
          "--footer-accent": accentColor || "var(--primary-color, #f97316)",
        } as React.CSSProperties
      }
    >
      <div className="max-w-[1200px] mx-auto">
        {/* Main Grid: Responsive Stacking */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          {/* Column 1: Brand Info */}
          <div className="flex flex-col gap-4">
            <DecoupledNode
              hidden={Boolean(layout?.isHidden?.["footer-1-brand"])}
              display="block"
              placeholder={
                <h3
                  className="text-xl"
                  style={{
                    fontFamily: brandStyle.fontFamily,
                    fontWeight: brandStyle.fontWeight,
                    fontStyle: brandStyle.fontStyle,
                    textTransform: brandStyle.textTransform,
                    lineHeight: brandStyle.lineHeight,
                    letterSpacing: brandStyle.letterSpacing,
                    fontSize: brandStyle.fontSize,
                  }}
                >
                  {brandName || "\u00A0"}
                </h3>
              }
            >
              <h3
                data-layout-node="footer-1-brand"
                ref={brandRef}
                className="text-xl"
                style={{
                  ...brandStyle,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: brandStyle.width ?? "100%",
                  minHeight: brandStyle.height,
                  margin: 0,
                }}
              >
                {brandName}
              </h3>
            </DecoupledNode>
            <DecoupledNode
              hidden={Boolean(layout?.isHidden?.["footer-1-desc"])}
              display="block"
              placeholder={
                <p
                  className="text-sm leading-relaxed"
                  style={{
                    fontFamily: descStyle.fontFamily,
                    fontWeight: descStyle.fontWeight,
                    fontStyle: descStyle.fontStyle,
                    textTransform: descStyle.textTransform,
                    lineHeight: descStyle.lineHeight,
                    letterSpacing: descStyle.letterSpacing,
                    fontSize: descStyle.fontSize,
                  }}
                >
                  {description || "\u00A0"}
                </p>
              }
            >
              <p
                data-layout-node="footer-1-desc"
                ref={descRef}
                className="text-sm leading-relaxed"
                style={{
                  ...descStyle,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: descStyle.width ?? "100%",
                  minHeight: descStyle.height,
                  margin: 0,
                }}
              >
                {description}
              </p>
            </DecoupledNode>
          </div>

          {/* Column 2: Quick Links */}
          <div className="flex flex-col gap-4">
            <h4
              className="text-base"
              style={{
                color: headingColor || "#111827",
                fontFamily: headingFontFamily || "var(--font-heading, inherit)",
                ...resolveTextStyles(layout, "footer-1-heading", undefined, {
                  fontWeight: "600",
                }),
              }}
            >
              Navigation
            </h4>
            <ul className="flex flex-col gap-2 text-sm" style={textStyles}>
              {navLinks.map((link, idx) => (
                <li
                  key={idx}
                  className="hover:text-[var(--footer-accent)] cursor-pointer transition-colors"
                >
                  <Link href={resolveStoreHref(link.url, "/")}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact Details */}
          {showContact && (
            <div className="flex flex-col gap-4">
              <h4
                className="text-base"
                style={{
                  color: headingColor || "#111827",
                  fontFamily:
                    headingFontFamily || "var(--font-heading, inherit)",
                  ...resolveTextStyles(layout, "footer-1-heading", undefined, {
                    fontWeight: "600",
                  }),
                }}
              >
                Contact
              </h4>
              <ul className="flex flex-col gap-3 text-sm" style={textStyles}>
                {email && (
                  <li className="flex items-center gap-2">
                    <StorefrontIcon
                      layout={layout}
                      id="footer-1-email-icon"
                      defaults={{ name: "mail", size: 16, padding: 0 }}
                    />
                    <span>{email}</span>
                  </li>
                )}
                {phone && (
                  <li className="flex items-center gap-2">
                    <StorefrontIcon
                      layout={layout}
                      id="footer-1-phone-icon"
                      defaults={{ name: "phone", size: 16, padding: 0 }}
                    />
                    <span>{phone}</span>
                  </li>
                )}
                {address && (
                  <li className="flex items-center gap-2">
                    <StorefrontIcon
                      layout={layout}
                      id="footer-1-address-icon"
                      defaults={{ name: "map-pin", size: 16, padding: 0 }}
                    />
                    <span>{address}</span>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Bottom Bar */}
        <div
          className="flex flex-col sm:flex-row justify-between items-center pt-8 gap-4"
          style={{ borderTop: `1px solid ${resolvedBorder}` }}
        >
          <p className="text-xs" style={{ ...textStyles, opacity: 0.8 }}>
            © {currentYear} {brandName.replace("_", "")}.{" "}
            {customCopyright || "All rights reserved."}
          </p>

          {/* Social Icons */}
          {showSocials && (
            <div className="flex items-center gap-4" style={textStyles}>
              {[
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
              ].map(({ key, href, Icon, label }) =>
                href ? (
                  <a
                    key={key}
                    href={href}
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
                ),
              )}
            </div>
          )}
        </div>
      </div>
      <MobileLayoutStyles
        layout={layout}
        ids={[
          "footer-1-brand",
          "footer-1-desc",
          "footer-1-email",
          "footer-1-phone",
          "footer-1-address",
          "footer-1-email-icon",
          "footer-1-phone-icon",
          "footer-1-address-icon",
        ]}
      />
    </footer>
  );
}
