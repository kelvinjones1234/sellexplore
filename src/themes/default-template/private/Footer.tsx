import React from "react";
import { MailIcon, MapPinIcon, PhoneIcon } from "@/src/components/icons";

/* =======================
   SOCIAL ICONS (Inline SVGs to fix Lucide export errors)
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
   FOOTER CANVAS COMPONENT
======================= */
export default function FooterCanvas() {
  return (
    <footer 
      className="w-full bg-[var(--color-bg-surface)] border-t border-[#e5e7eb] py-12 px-4 mt-12"
      // Apply the global body font to the main wrapper so children inherit it naturally
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      <div className="max-w-[1200px] mx-auto">
        {/* Main Grid: Responsive Stacking */}
        <div className="grid grid-cols-1 @md:grid-cols-2 @lg:grid-cols-4 gap-8 mb-12">
          {/* Column 1: Brand Info */}
          <div className="flex flex-col gap-4">
            <h3 
              className="text-xl font-bold text-[var(--color-text-primary)]"
              // Override with the global heading font specifically for titles
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            >
              MyBrand_
            </h3>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              Crafting premium digital experiences and curated lifestyle
              essentials for the modern explorer.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div className="flex flex-col gap-4">
            <h4 
              className="font-semibold text-[var(--color-text-primary)]"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            >
              Navigation
            </h4>
            <ul className="flex flex-col gap-2 text-sm text-[var(--color-text-secondary)]">
              <li className="hover:text-[var(--color-brand-primary)] cursor-pointer transition-colors">
                Shop All
              </li>
              <li className="hover:text-[var(--color-brand-primary)] cursor-pointer transition-colors">
                Featured
              </li>
              <li className="hover:text-[var(--color-brand-primary)] cursor-pointer transition-colors">
                Recent Arrivals
              </li>
              <li className="hover:text-[var(--color-brand-primary)] cursor-pointer transition-colors">
                Contact Us
              </li>
            </ul>
          </div>

          {/* Column 3: Contact Details */}
          <div className="flex flex-col gap-4">
            <h4 
              className="font-semibold text-[var(--color-text-primary)]"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            >
              Contact
            </h4>
            <ul className="flex flex-col gap-3 text-sm text-[var(--color-text-secondary)]">
              <li className="flex items-center gap-2">
                <MailIcon className="w-4 h-4" /> hello@mybrand.com
              </li>
              <li className="flex items-center gap-2">
                <PhoneIcon className="w-4 h-4" /> +234 800 000 0000
              </li>
              <li className="flex items-center gap-2">
                <MapPinIcon className="w-4 h-4" /> Lagos, Nigeria
              </li>
            </ul>
          </div>
        </div>

        {/* Footer Bottom Bar */}
        <div className="flex flex-col @sm:flex-row justify-between items-center pt-8 border-t border-[#e5e7eb] gap-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            © {new Date().getFullYear()} MyBrand. All rights reserved.
          </p>

          {/* Replaced Lucide icons with custom SVGs */}
          <div className="flex items-center gap-4 text-[var(--color-text-secondary)]">
            <InstagramIcon
              className="hover:text-[var(--color-brand-primary)] cursor-pointer transition-colors w-[18px] h-[18px]"
            />
            <TwitterIcon
              className="hover:text-[var(--color-brand-primary)] cursor-pointer transition-colors w-[18px] h-[18px]"
            />
            <LinkedinIcon
              className="hover:text-[var(--color-brand-primary)] cursor-pointer transition-colors w-[18px] h-[18px]"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}