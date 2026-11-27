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
  type LayoutShape,
} from "@/src/storefront-core/layout-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import { StorefrontIcon } from "@/src/storefront-core/storefront-icon";
import {
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";

/* =======================
   TYPES & DEFAULT PROPS
======================= */
export interface FooterLink {
  label: string;
  url: string;
}

export interface FooterUIProps {
  layout?: LayoutShape;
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

function extractPlaceholderTextStyle(
  style: React.CSSProperties,
): React.CSSProperties {
  return {
    fontFamily: style.fontFamily,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    textTransform: style.textTransform,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    fontSize: style.fontSize,
  };
}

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

  const resolvedBrand = useResolvedContent(layout, "footer-1-brand", brandName);
  const resolvedDesc = useResolvedContent(layout, "footer-1-desc", description);
  const resolvedNavHeading = useResolvedContent(
    layout,
    "footer-1-nav-heading",
    "Navigation",
  );
  const resolvedContactHeading = useResolvedContent(
    layout,
    "footer-1-contact-heading",
    "Contact",
  );
  const resolvedEmail = useResolvedContent(layout, "footer-1-email", email ?? "");
  const resolvedPhone = useResolvedContent(layout, "footer-1-phone", phone ?? "");
  const resolvedAddress = useResolvedContent(
    layout,
    "footer-1-address",
    address ?? "",
  );
  const defaultCopyright = `© ${currentYear} ${resolvedBrand.replace("_", "")}. ${
    customCopyright || "All rights reserved."
  }`;
  const resolvedCopyright = useResolvedContent(
    layout,
    "footer-1-copyright",
    defaultCopyright,
  );

  // Shared legacy text/heading styles (used as fallback when per-node styles are unset)
  const textStyles: React.CSSProperties = {
    color: textColor || "#4b5563",
    fontFamily: textFontFamily || "var(--font-body, inherit)",
    ...resolveTextStyles(layout, "footer-1-text", undefined, {
      fontWeight: "normal",
    }),
  };

  const legacyHeadingStyles: React.CSSProperties = {
    color: headingColor || "#1f2937",
    fontFamily: headingFontFamily || "var(--font-heading, inherit)",
    ...resolveTextStyles(layout, "footer-1-heading", undefined, {
      fontWeight: "600",
    }),
  };

  const { ref: brandRef, style: brandStyle } =
    useScaledTextStyle<HTMLHeadingElement>(layout, "footer-1-brand", {
      color: brandNameColor || "#1f2937",
      fontFamily: brandNameFontFamily || "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, "footer-1-brand", undefined, {
        fontWeight: "700",
      }),
      ...resolveSpatialStyles(layout, "footer-1-brand"),
    });

  const { ref: descRef, style: descStyle } =
    useScaledTextStyle<HTMLParagraphElement>(layout, "footer-1-desc", {
      ...textStyles,
      ...resolveTextStyles(layout, "footer-1-desc", undefined, {
        fontWeight: "normal",
      }),
      ...resolveSpatialStyles(layout, "footer-1-desc"),
    });

  const { ref: navHeadingRef, style: navHeadingStyle } =
    useScaledTextStyle<HTMLHeadingElement>(layout, "footer-1-nav-heading", {
      ...legacyHeadingStyles,
      ...resolveTextStyles(layout, "footer-1-nav-heading", undefined, {
        fontWeight: "600",
      }),
      ...resolveSpatialStyles(layout, "footer-1-nav-heading"),
    });

  const { ref: contactHeadingRef, style: contactHeadingStyle } =
    useScaledTextStyle<HTMLHeadingElement>(
      layout,
      "footer-1-contact-heading",
      {
        ...legacyHeadingStyles,
        ...resolveTextStyles(layout, "footer-1-contact-heading", undefined, {
          fontWeight: "600",
        }),
        ...resolveSpatialStyles(layout, "footer-1-contact-heading"),
      },
    );

  const { ref: emailRef, style: emailStyle } =
    useScaledTextStyle<HTMLSpanElement>(layout, "footer-1-email", {
      ...textStyles,
      ...resolveTextStyles(layout, "footer-1-email", undefined, {
        fontWeight: "normal",
      }),
      ...resolveSpatialStyles(layout, "footer-1-email"),
    });

  const { ref: phoneRef, style: phoneStyle } =
    useScaledTextStyle<HTMLSpanElement>(layout, "footer-1-phone", {
      ...textStyles,
      ...resolveTextStyles(layout, "footer-1-phone", undefined, {
        fontWeight: "normal",
      }),
      ...resolveSpatialStyles(layout, "footer-1-phone"),
    });

  const { ref: addressRef, style: addressStyle } =
    useScaledTextStyle<HTMLSpanElement>(layout, "footer-1-address", {
      ...textStyles,
      ...resolveTextStyles(layout, "footer-1-address", undefined, {
        fontWeight: "normal",
      }),
      ...resolveSpatialStyles(layout, "footer-1-address"),
    });

  const { ref: copyrightRef, style: copyrightStyle } =
    useScaledTextStyle<HTMLParagraphElement>(layout, "footer-1-copyright", {
      color: textColor || "#9ca3af",
      fontFamily: textFontFamily || "var(--font-body, inherit)",
      ...resolveTextStyles(layout, "footer-1-text"),
      ...resolveTextStyles(layout, "footer-1-copyright", undefined, {
        fontWeight: "normal",
      }),
      ...resolveSpatialStyles(layout, "footer-1-copyright"),
    });

  const contactItems = [
    {
      iconId: "footer-1-email-icon",
      defaultIcon: "mail",
      textId: "footer-1-email",
      value: resolvedEmail,
      ref: emailRef,
      style: emailStyle,
    },
    {
      iconId: "footer-1-phone-icon",
      defaultIcon: "phone",
      textId: "footer-1-phone",
      value: resolvedPhone,
      ref: phoneRef,
      style: phoneStyle,
    },
    {
      iconId: "footer-1-address-icon",
      defaultIcon: "map-pin",
      textId: "footer-1-address",
      value: resolvedAddress,
      ref: addressRef,
      style: addressStyle,
    },
  ] as const;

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
                  style={extractPlaceholderTextStyle(brandStyle)}
                >
                  {resolvedBrand || "\u00A0"}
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
                {resolvedBrand}
              </h3>
            </DecoupledNode>
            <DecoupledNode
              hidden={Boolean(layout?.isHidden?.["footer-1-desc"])}
              display="block"
              placeholder={
                <p
                  className="text-sm leading-relaxed"
                  style={extractPlaceholderTextStyle(descStyle)}
                >
                  {resolvedDesc || "\u00A0"}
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
                {resolvedDesc}
              </p>
            </DecoupledNode>
          </div>

          {/* Column 2: Quick Links */}
          <div className="flex flex-col gap-4">
            <DecoupledNode
              hidden={Boolean(layout?.isHidden?.["footer-1-nav-heading"])}
              display="block"
              placeholder={
                <h4
                  className="text-base"
                  style={extractPlaceholderTextStyle(navHeadingStyle)}
                >
                  {resolvedNavHeading || "\u00A0"}
                </h4>
              }
            >
              <h4
                data-layout-node="footer-1-nav-heading"
                ref={navHeadingRef}
                className="text-base"
                style={{
                  ...navHeadingStyle,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: navHeadingStyle.width ?? "100%",
                  minHeight: navHeadingStyle.height,
                  margin: 0,
                }}
              >
                {resolvedNavHeading}
              </h4>
            </DecoupledNode>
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
              <DecoupledNode
                hidden={Boolean(layout?.isHidden?.["footer-1-contact-heading"])}
                display="block"
                placeholder={
                  <h4
                    className="text-base"
                    style={extractPlaceholderTextStyle(contactHeadingStyle)}
                  >
                    {resolvedContactHeading || "\u00A0"}
                  </h4>
                }
              >
                <h4
                  data-layout-node="footer-1-contact-heading"
                  ref={contactHeadingRef}
                  className="text-base"
                  style={{
                    ...contactHeadingStyle,
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: contactHeadingStyle.width ?? "100%",
                    minHeight: contactHeadingStyle.height,
                    margin: 0,
                  }}
                >
                  {resolvedContactHeading}
                </h4>
              </DecoupledNode>
              <ul className="flex flex-col gap-3 text-sm" style={textStyles}>
                {contactItems.map((item) => {
                  const isHidden = Boolean(layout?.isHidden?.[item.textId]);
                  if (!item.value.trim() || isHidden) return null;
                  return (
                    <li key={item.textId} className="flex items-center gap-2">
                      <StorefrontIcon
                        layout={layout}
                        id={item.iconId}
                        defaults={{ name: item.defaultIcon, size: 16, padding: 0 }}
                      />
                      <DecoupledNode
                        display="block"
                        wrapperClassName="min-w-0 flex-1"
                        placeholder={
                          <span
                            className="block text-sm"
                            style={extractPlaceholderTextStyle(item.style)}
                          >
                            {item.value || "\u00A0"}
                          </span>
                        }
                      >
                        <span
                          data-layout-node={item.textId}
                          ref={item.ref}
                          className="block text-sm"
                          style={{
                            ...item.style,
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: item.style.width ?? "100%",
                            minHeight: item.style.height,
                            margin: 0,
                          }}
                        >
                          {item.value}
                        </span>
                      </DecoupledNode>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Bottom Bar */}
        <div
          className="flex flex-col sm:flex-row justify-between items-center pt-8 gap-4"
          style={{ borderTop: `1px solid ${resolvedBorder}` }}
        >
          <DecoupledNode
            hidden={Boolean(layout?.isHidden?.["footer-1-copyright"])}
            display="inline-block"
            placeholder={
              <p
                className="text-xs"
                style={extractPlaceholderTextStyle(copyrightStyle)}
              >
                {resolvedCopyright || "\u00A0"}
              </p>
            }
          >
            <p
              data-layout-node="footer-1-copyright"
              ref={copyrightRef}
              className="text-xs"
              style={{
                ...copyrightStyle,
                position: "absolute",
                top: 0,
                left: 0,
                width: copyrightStyle.width ?? "100%",
                minHeight: copyrightStyle.height,
                margin: 0,
              }}
            >
              {resolvedCopyright}
            </p>
          </DecoupledNode>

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
          "footer-1-nav-heading",
          "footer-1-contact-heading",
          "footer-1-email",
          "footer-1-phone",
          "footer-1-address",
          "footer-1-copyright",
          "footer-1-email-icon",
          "footer-1-phone-icon",
          "footer-1-address-icon",
        ]}
      />
    </footer>
  );
}
