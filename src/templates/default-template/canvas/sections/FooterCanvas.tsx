"use client";

import React from "react";
import {
  InstagramIcon,
  LinkedinIcon,
  TwitterIcon,
} from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import CanvasSectionWrapper from "@/src/builder/CanvasSectionWrapper";
import EditableIcon from "@/src/builder/EditableIcon";

const EMPTY_FOOTER_PROPS: Record<string, unknown> = {};

/* =======================
   FOOTER CANVAS COMPONENT
   Brand + contact columns are auto-filled from the seller's store details
   (entered in dashboard store settings) and are read-only here — they are
   never editable directly on the canvas. When a field is empty it shows a
   muted placeholder instead.
======================= */
export default function FooterCanvas() {
  const navItems = useBuilderStore((state) => state.navigation);
  const storeInfo = useBuilderStore((state) => state.storeInfo);
  const footerProps = useBuilderStore(
    (state) => state.sectionProps["footer-1"] || EMPTY_FOOTER_PROPS,
  );

  const brandName = storeInfo.storeName || "MyBrand_";
  const description =
    storeInfo.description ||
    "Crafting premium digital experiences and curated lifestyle essentials for the modern explorer.";
  const contactEmail = storeInfo.contactEmail || "hello@mybrand.com";
  const phone = storeInfo.phone || "+234 800 000 0000";
  const address = storeInfo.address || "Lagos, Nigeria";
  const hasContactDetails =
    !!storeInfo.contactEmail || !!storeInfo.phone || !!storeInfo.address;

  const bgColor =
    (footerProps.backgroundColor as string | undefined) || "#ffffff";
  const borderColor =
    (footerProps.borderColor as string | undefined) || "#e5e7eb";
  const showContact = footerProps.showContact !== false;
  const showSocials = footerProps.showSocials !== false;
  const customCopyright =
    (footerProps.copyrightText as string | undefined)?.trim() || "";

  return (
    <CanvasSectionWrapper sectionId="footer-1" pageId="home">
      <footer
        className="w-full py-12 px-4 mt-12 transition-colors duration-200"
        style={{
          fontFamily: "var(--font-body, inherit)",
          backgroundColor: bgColor,
          borderTop: `1px solid ${borderColor}`,
        }}
      >
        <div className="max-w-[1200px] mx-auto">
          {/* Main Grid: Responsive Stacking */}
          <div className="grid grid-cols-1 @md:grid-cols-2 @lg:grid-cols-4 gap-8 mb-12">
            {/* Column 1: Brand Info (auto-filled from store details, read-only) */}
            <div className="flex flex-col gap-4">
              <h3
                className="text-xl font-bold text-[#1f2937]"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                {brandName}
              </h3>
              <p className="text-sm text-[#4b5563] leading-relaxed">
                {description}
              </p>
            </div>

            {/* Column 2: Quick Links */}
            <div className="flex flex-col gap-4">
              <h4
                className="font-semibold text-[#1f2937]"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                Navigation
              </h4>
              <ul className="flex flex-col gap-2 text-sm text-[#4b5563]">
                {navItems.map((item, idx) => (
                  <li key={idx} className="cursor-default select-none">
                    {item.label}
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Contact Details */}
            {showContact && (
              <div className="flex flex-col gap-4">
                <h4
                  className="font-semibold text-[#1f2937]"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  Contact
                </h4>
                <ul className="flex flex-col gap-3 text-sm text-[#4b5563]">
                  <li className="flex items-center gap-2">
                    <EditableIcon
                      id="footer-1-email-icon"
                      defaultIcon="mail"
                      label="Email Icon"
                      defaultSize={16}
                      defaultPadding={0}
                      minWidth={12}
                      maxWidth={64}
                    />
                    <span className={contactEmail ? "" : "opacity-60"}>
                      {contactEmail}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <EditableIcon
                      id="footer-1-phone-icon"
                      defaultIcon="phone"
                      label="Phone Icon"
                      defaultSize={16}
                      defaultPadding={0}
                      minWidth={12}
                      maxWidth={64}
                    />
                    <span className={phone ? "" : "opacity-60"}>{phone}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <EditableIcon
                      id="footer-1-address-icon"
                      defaultIcon="map-pin"
                      label="Location Icon"
                      defaultSize={16}
                      defaultPadding={0}
                      minWidth={12}
                      maxWidth={64}
                    />
                    <span className={address ? "" : "opacity-60"}>{address}</span>
                  </li>
                  {!hasContactDetails && (
                    <li className="text-xs text-[#9ca3af] italic">
                      Add your contact details in Store Settings to fill these in.
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>

          {/* Footer Bottom Bar */}
          <div
            className="flex flex-col @sm:flex-row justify-between items-center pt-8 gap-4"
            style={{ borderTop: `1px solid ${borderColor}` }}
          >
            <p className="text-xs text-[#9ca3af]">
              © {new Date().getFullYear()} {brandName.replace("_", "")}.{" "}
              {customCopyright || "All rights reserved."}
            </p>

            {showSocials && (
              <div className="flex items-center gap-4 text-[#4b5563]">
                <InstagramIcon className="cursor-default w-[18px] h-[18px]" />
                <TwitterIcon className="cursor-default w-[18px] h-[18px]" />
                <LinkedinIcon className="cursor-default w-[18px] h-[18px]" />
              </div>
            )}
          </div>
        </div>
      </footer>
    </CanvasSectionWrapper>
  );
}