"use client";

import {
  InstagramIcon,
  LinkedinIcon,
  TwitterIcon,
} from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import EditableIcon from "@/src/builder/editable-icon";
import EditableText from "@/src/builder/editable-text";

const EMPTY_FOOTER_PROPS: Record<string, unknown> = {};

/* =======================
   FOOTER CANVAS COMPONENT
======================= */
export default function FooterCanvas() {
  const navItems = useBuilderStore((state) => state.navigation);
  const storeInfo = useBuilderStore((state) => state.storeInfo);
  const footerProps = useBuilderStore(
    (state) => state.sectionProps["footer-1"] || EMPTY_FOOTER_PROPS,
  );
  const editedBrand = useBuilderStore((state) => state.content["footer-1-brand"]);

  const brandName = storeInfo.storeName || "MyBrand_";
  const description =
    storeInfo.description ||
    "Crafting premium digital experiences and curated lifestyle essentials for the modern explorer.";
  const contactEmail = storeInfo.contactEmail || "hello@mybrand.com";
  const phone = storeInfo.phone || "+234 800 000 0000";
  const address = storeInfo.address || "Lagos, Nigeria";

  const bgColor =
    (footerProps.backgroundColor as string | undefined) || "#ffffff";
  const borderColor =
    (footerProps.borderColor as string | undefined) || "#e5e7eb";
  const showContact = footerProps.showContact !== false;
  const showSocials = footerProps.showSocials !== false;
  const customCopyright =
    (footerProps.copyrightText as string | undefined)?.trim() || "";

  const effectiveBrand = (editedBrand || brandName).replace("_", "");
  const defaultCopyright = `© ${new Date().getFullYear()} ${effectiveBrand}. ${
    customCopyright || "All rights reserved."
  }`;

  const contactItems = [
    {
      iconId: "footer-1-email-icon",
      defaultIcon: "mail",
      iconLabel: "Email Icon",
      textId: "footer-1-email",
      defaultText: contactEmail,
    },
    {
      iconId: "footer-1-phone-icon",
      defaultIcon: "phone",
      iconLabel: "Phone Icon",
      textId: "footer-1-phone",
      defaultText: phone,
    },
    {
      iconId: "footer-1-address-icon",
      defaultIcon: "map-pin",
      iconLabel: "Location Icon",
      textId: "footer-1-address",
      defaultText: address,
    },
  ] as const;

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
            {/* Column 1: Brand Info */}
            <div className="flex flex-col gap-4">
              <EditableText
                id="footer-1-brand"
                as="h3"
                defaultText={brandName}
                className="text-xl font-bold text-[#1f2937] block"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
                resizable={true}
                minWidth={100}
                maxWidth={360}
              />
              <EditableText
                id="footer-1-desc"
                as="p"
                defaultText={description}
                className="text-sm text-[#4b5563] leading-relaxed block"
                style={{ fontFamily: "var(--font-body, inherit)" }}
                resizable={true}
                minWidth={140}
                maxWidth={420}
              />
            </div>

            {/* Column 2: Quick Links */}
            <div className="flex flex-col gap-4">
              <EditableText
                id="footer-1-nav-heading"
                as="h4"
                defaultText="Navigation"
                className="font-semibold text-[#1f2937] block"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
                resizable={true}
                minWidth={80}
                maxWidth={260}
              />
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
                <EditableText
                  id="footer-1-contact-heading"
                  as="h4"
                  defaultText="Contact"
                  className="font-semibold text-[#1f2937] block"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                  resizable={true}
                  minWidth={80}
                  maxWidth={260}
                />
                <ul className="flex flex-col gap-3 text-sm text-[#4b5563]">
                  {contactItems.map((item) => (
                    <li key={item.textId} className="flex items-center gap-2">
                      <EditableIcon
                        id={item.iconId}
                        defaultIcon={item.defaultIcon}
                        label={item.iconLabel}
                        defaultSize={16}
                        defaultPadding={0}
                        minWidth={12}
                        maxWidth={64}
                      />
                      <EditableText
                        id={item.textId}
                        as="span"
                        defaultText={item.defaultText}
                        className="text-sm text-[#4b5563] block min-w-0 flex-1"
                        style={{ fontFamily: "var(--font-body, inherit)" }}
                        resizable={true}
                        minWidth={80}
                        maxWidth={320}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Footer Bottom Bar */}
          <div
            className="flex flex-col @sm:flex-row justify-between items-center pt-8 gap-4"
            style={{ borderTop: `1px solid ${borderColor}` }}
          >
            <EditableText
              id="footer-1-copyright"
              as="p"
              defaultText={defaultCopyright}
              className="text-xs text-[#9ca3af] block"
              style={{ fontFamily: "var(--font-body, inherit)" }}
              resizable={true}
              minWidth={140}
              maxWidth={560}
            />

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
