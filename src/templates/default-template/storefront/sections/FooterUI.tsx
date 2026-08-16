"use client";

import React from "react";
import { MailIcon, MapPinIcon, PhoneIcon } from "@/src/components/icons";
import {
  resolveSpatialStyles,
  resolveTextStyles,
  MobileLayoutStyles,
} from "../../shared/layoutUtils";
import { useScaledTextStyle } from "../../shared/useScaledTextStyle";

/* =======================
   SOCIAL ICONS (Inline SVGs)
======================= */
const InstagramIcon = ({ size = 18, className = "" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const TwitterIcon = ({ size = 18, className = "" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
  </svg>
);

const LinkedinIcon = ({ size = 18, className = "" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

/* =======================
   TYPES & DEFAULT PROPS
======================= */
export interface FooterLink {
  label: string;
  url: string;
}

export interface FooterUIProps {
  layout?: any;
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
  { label: "Shop All", url: "#" },
  { label: "Featured", url: "#" },
  { label: "Recent Arrivals", url: "#" },
  { label: "Contact Us", url: "#" },
];

/* =======================
   MAIN PUBLIC COMPONENT
======================= */
export default function FooterUI({
  layout,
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

  backgroundColor = "#ffffff",
  borderColor = "#e5e7eb",
  accentColor,
}: FooterUIProps) {
  const currentYear = new Date().getFullYear();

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
          backgroundColor: backgroundColor,
          borderTop: `1px solid ${borderColor}`,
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
            <h3
              data-layout-node="footer-1-brand"
              ref={brandRef}
              className="text-xl"
              style={brandStyle}
            >
              {brandName}
            </h3>
            <p
              data-layout-node="footer-1-desc"
              ref={descRef}
              className="text-sm leading-relaxed"
              style={descStyle}
            >
              {description}
            </p>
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
                  <a href={link.url}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact Details */}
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
              Contact
            </h4>
            <ul className="flex flex-col gap-3 text-sm" style={textStyles}>
              {email && (
                <li className="flex items-center gap-2">
                  <MailIcon className="w-4 h-4" /> {email}
                </li>
              )}
              {phone && (
                <li className="flex items-center gap-2">
                  <PhoneIcon className="w-4 h-4" /> {phone}
                </li>
              )}
              {address && (
                <li className="flex items-center gap-2">
                  <MapPinIcon className="w-4 h-4" /> {address}
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Footer Bottom Bar */}
        <div
          className="flex flex-col sm:flex-row justify-between items-center pt-8 gap-4"
          style={{ borderTop: `1px solid ${borderColor}` }}
        >
          <p className="text-xs" style={{ ...textStyles, opacity: 0.8 }}>
            © {currentYear} {brandName.replace("_", "")}. All rights reserved.
          </p>

          {/* Social Icons */}
          <div className="flex items-center gap-4" style={textStyles}>
            <InstagramIcon
              className="hover:text-[var(--footer-accent)] cursor-pointer transition-colors w-[18px] h-[18px]"
            />
            <TwitterIcon
              className="hover:text-[var(--footer-accent)] cursor-pointer transition-colors w-[18px] h-[18px]"
            />
            <LinkedinIcon
              className="hover:text-[var(--footer-accent)] cursor-pointer transition-colors w-[18px] h-[18px]"
            />
          </div>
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
        ]}
      />
    </footer>
  );
}
