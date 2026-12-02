"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  InstagramIcon,
  LinkedinIcon,
  MailIcon,
  MapPinIcon,
  MenuIcon,
  PhoneIcon,
  SearchIcon,
  ShoppingCartIcon,
  TwitterIcon,
  XIcon,
} from "@/src/components/icons";
import { useOptionalCart } from "@/src/context/cart-context";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { useOptionalCartDrawer } from "@/src/storefront-core/cart-drawer-context";
import {
  OS2EditableText,
  resolveBlockStyleCss,
} from "@/src/storefront-core/os2/editable-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import { BlockFrame } from "@/src/storefront-core/os2/section-frame";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

export function AnnouncementBarSection({
  sectionId,
  scope,
  settings,
  storeSlug,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const rawText =
    typeof settings.text === "string" ? settings.text : "";
  const text = rawText.trim()
    ? rawText
    : "Complimentary delivery on curated orders this week";
  const linkHref =
    typeof settings.linkHref === "string" && settings.linkHref.trim()
      ? settings.linkHref.trim()
      : "";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "#0F0E0D";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "#FFFFFF";

  const label = (
    <OS2EditableText
      value={text}
      rawValue={rawText || text}
      as="span"
      scope={scope}
      sectionId={sectionId}
      settingKey="text"
      className="text-[11px] sm:text-xs font-medium tracking-[-0.01em] truncate"
    />
  );

  return (
    <div
      className="w-full py-2 px-4 text-center flex items-center justify-center"
      style={{ backgroundColor, color: textColor }}
    >
      {linkHref ? (
        <Link
          href={resolveHref(linkHref)}
          onClick={(e) => {
            if (isDesignMode) {
              e.preventDefault();
              onNavigateInEditor?.(linkHref);
            }
          }}
          className="hover:opacity-85 transition-opacity inline-flex items-center max-w-full"
        >
          {label}
        </Link>
      ) : (
        label
      )}
    </div>
  );
}

export function HeaderNavbarSection({
  settings,
  storeData,
  storeSlug,
  navigation,
}: OS2SectionRenderProps) {
  const router = useRouter();
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const cart = useOptionalCart();
  const cartDrawer = useOptionalCartDrawer();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const sticky = settings.sticky !== false;
  const floatingPill = settings.floatingPill !== false;
  const showLogo = settings.showLogo !== false;
  const showSearch = settings.showSearch !== false;
  const showCartButton = settings.showCartButton !== false;

  const storeName = storeData.store_name || "My Store";
  const logoUrl = typeof storeData.logo === "string" ? storeData.logo : "";
  const count = cart ? cart.getCartItemCount() : 0;

  const navItems =
    navigation.length > 0
      ? navigation
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (isDesignMode) {
      e.preventDefault();
      onNavigateInEditor?.(href);
    }
    setMobileMenuOpen(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchOpen(false);
      return;
    }
    if (isDesignMode) {
      onNavigateInEditor?.("/categories");
      setSearchOpen(false);
      return;
    }
    const base = resolveHref("/categories");
    const sep = base.includes("?") ? "&" : "?";
    router.push(`${base}${sep}q=${encodeURIComponent(trimmed)}`);
    setSearchOpen(false);
  };

  return (
    <>
      <div
        className={`${
          sticky
            ? "sticky top-[var(--preview-banner-height,0px)] z-30"
            : "relative z-20"
        } w-full ${floatingPill ? "px-3 sm:px-6 pt-3 sm:pt-4 pb-1" : "border-b border-black/[0.08]"}`}
        style={{
          backgroundColor: floatingPill
            ? "transparent"
            : "var(--brand-bg, #ffffff)",
        }}
      >
        <header
          className={`mx-auto transition-[box-shadow,background-color] duration-200 ${
            floatingPill
              ? "rounded-full bg-white/95 backdrop-blur-md border border-black/[0.08] shadow-[0_4px_20px_rgba(0,0,0,0.06)] px-4 sm:px-6"
              : "px-3 sm:px-6"
          }`}
          style={{
            maxWidth: "var(--os2-container-max, 1200px)",
            color: floatingPill ? "#0F0E0D" : "var(--brand-text, #0f0e0d)",
          }}
        >
          <div
            className="relative flex items-center justify-between gap-4"
            style={{ minHeight: "var(--navbar-height, 64px)" }}
          >
            <div
              className={`flex items-center gap-2.5 min-w-0 transition-opacity duration-150 ${
                searchOpen ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                className="md:hidden w-10 h-10 -ml-1.5 rounded-full inline-flex items-center justify-center hover:bg-black/5 active:scale-[0.96] transition-transform cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <XIcon className="w-5 h-5" strokeWidth={1.6} />
                ) : (
                  <MenuIcon className="w-5 h-5" strokeWidth={1.6} />
                )}
              </button>

              <Link
                href={resolveHref("/")}
                onClick={(e) => handleNavClick(e, "/")}
                className="flex items-center gap-2.5 min-w-0"
              >
                {showLogo && logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`${storeName} logo`}
                    className="w-8 h-8 object-cover shrink-0 outline outline-1 outline-black/10"
                    style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
                  />
                ) : null}
                <span
                  className="text-base sm:text-lg font-semibold tracking-[-0.03em] truncate"
                  style={{ fontFamily: "var(--font-heading, inherit)" }}
                >
                  {storeName}
                </span>
              </Link>
            </div>

            <nav
              className={`hidden md:flex items-center gap-7 transition-opacity duration-150 ${
                searchOpen ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              {navItems.map((item, idx) => (
                <Link
                  key={`${item.label}-${item.href}-${idx}`}
                  href={resolveHref(item.href)}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className="text-sm font-medium opacity-75 hover:opacity-100 transition-opacity"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div
              className={`flex items-center gap-1.5 shrink-0 transition-opacity duration-150 ${
                searchOpen ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              {showSearch ? (
                <button
                  type="button"
                  aria-label="Open product search"
                  onClick={() => setSearchOpen(true)}
                  className="w-10 h-10 rounded-full inline-flex items-center justify-center hover:bg-black/5 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <SearchIcon className="w-[18px] h-[18px]" strokeWidth={1.6} />
                </button>
              ) : null}

              {showCartButton ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!isDesignMode) {
                      cartDrawer?.openCart();
                    }
                  }}
                  aria-label="Open cart"
                  className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full text-xs font-semibold text-white active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 cursor-pointer shrink-0"
                  style={{ backgroundColor: "var(--brand-primary, #bc5633)" }}
                >
                  <ShoppingCartIcon className="w-4 h-4" strokeWidth={1.75} />
                  <span className="tabular-nums">{count}</span>
                </button>
              ) : null}
            </div>

            {searchOpen ? (
              <form
                onSubmit={handleSearchSubmit}
                className="absolute inset-0 z-20 flex items-center gap-2 px-2 bg-white rounded-full"
              >
                <SearchIcon
                  className="w-4 h-4 text-black/45 shrink-0 ml-1"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products in store…"
                  aria-label="Search products"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setSearchOpen(false);
                  }}
                  className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-[#0F0E0D] placeholder:text-black/45 outline-none"
                />
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-black/5 active:scale-[0.96] transition-transform cursor-pointer"
                >
                  <XIcon className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </form>
            ) : null}
          </div>
        </header>
      </div>

      {mobileMenuOpen ? (
        <div className="md:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative ml-auto h-full w-72 max-w-[85vw] bg-white text-[#0F0E0D] border-l border-black/10 shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-4 h-14 border-b border-black/[0.08]">
              <span className="text-sm font-semibold">Menu</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center hover:bg-black/5"
              >
                <XIcon className="w-5 h-5" strokeWidth={1.6} />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item, idx) => (
                <Link
                  key={`drawer-${item.label}-${item.href}-${idx}`}
                  href={resolveHref(item.href)}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className="flex items-center h-11 px-3 rounded-xl text-sm font-medium hover:bg-black/5"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function FooterColumnsSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  storeData,
  storeSlug,
  colorSchemes,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = colorSchemes?.[schemeKey];

  const storeName = storeData.store_name || "My Store";
  const description =
    typeof settings.description === "string" && settings.description.trim()
      ? settings.description
      : storeData.description ||
        "Curated everyday products crafted with dependable quality.";
  const showContact = settings.showContact !== false;
  const showSocials = settings.showSocials !== false;
  const copyrightText =
    typeof settings.copyrightText === "string" && settings.copyrightText.trim()
      ? settings.copyrightText.trim()
      : "All rights reserved.";
  const currentYear = new Date().getFullYear();

  const socialLinks =
    storeData.socialLinks &&
    typeof storeData.socialLinks === "object" &&
    !Array.isArray(storeData.socialLinks)
      ? (storeData.socialLinks as Record<string, string>)
      : {};

  return (
    <footer
      className="w-full border-t border-black/10 px-3 sm:px-6 py-10 sm:py-14 mt-auto"
      style={{
        backgroundColor: scheme?.background ?? "var(--brand-bg, #ffffff)",
        color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className="mx-auto space-y-10"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <h3
              className="text-lg font-semibold tracking-[-0.02em]"
              style={{ fontFamily: "var(--font-heading, inherit)" }}
            >
              {storeName}
            </h3>
            <OS2EditableText
              value={description}
              rawValue={
                typeof settings.description === "string" && settings.description.trim()
                  ? settings.description
                  : description
              }
              as="p"
              scope={scope}
              sectionId={sectionId}
              settingKey="description"
              multiline
              className="text-sm opacity-70 leading-relaxed"
            />
          </div>

          {blockOrder.map((blockId, idx) => {
            const block = blocks[blockId];
            if (!block || block.disabled || block.type !== "link_list") {
              return null;
            }
            const heading =
              typeof block.settings.heading === "string" &&
              block.settings.heading.trim()
                ? block.settings.heading
                : "Links";
            const rawLines =
              typeof block.settings.linksText === "string"
                ? block.settings.linksText
                : "";
            const links = rawLines
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line) => {
                const [labelPart, hrefPart] = line.split("|").map((s) => s.trim());
                return {
                  label: labelPart || "Link",
                  href: hrefPart || "/",
                };
              });

            return (
              <BlockFrame
                key={blockId}
                scope={scope}
                sectionId={sectionId}
                blockId={blockId}
                blockType={block.type}
                label={heading}
                index={idx}
                totalCount={blockOrder.length}
                draggableBlock
                className="space-y-3"
                style={resolveBlockStyleCss(block.style)}
              >
                <h4 className="text-xs font-semibold uppercase tracking-[0.12em] opacity-60">
                  {heading}
                </h4>
                <ul className="space-y-2 text-sm">
                  {links.map((link, idx) => (
                    <li key={`${link.label}-${idx}`}>
                      <Link
                        href={resolveHref(link.href)}
                        onClick={(e) => {
                          if (isDesignMode) {
                            e.preventDefault();
                            onNavigateInEditor?.(link.href);
                          }
                        }}
                        className="opacity-80 hover:opacity-100 transition-opacity"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </BlockFrame>
            );
          })}

          {showContact ? (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-[0.12em] opacity-60">
                Contact
              </h4>
              <ul className="space-y-2.5 text-sm opacity-80">
                {storeData.contactEmail ? (
                  <li className="flex items-center gap-2 min-w-0">
                    <MailIcon className="w-4 h-4 shrink-0 opacity-70" strokeWidth={1.6} />
                    <span className="truncate">{storeData.contactEmail}</span>
                  </li>
                ) : null}
                {storeData.phone ? (
                  <li className="flex items-center gap-2 min-w-0">
                    <PhoneIcon className="w-4 h-4 shrink-0 opacity-70" strokeWidth={1.6} />
                    <span className="tabular-nums truncate">{storeData.phone}</span>
                  </li>
                ) : null}
                {storeData.address ? (
                  <li className="flex items-center gap-2 min-w-0">
                    <MapPinIcon className="w-4 h-4 shrink-0 opacity-70" strokeWidth={1.6} />
                    <span className="truncate">{String(storeData.address)}</span>
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="pt-6 border-t border-black/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs opacity-65">
          <p className="tabular-nums">
            © {currentYear} {storeName}. {copyrightText}
          </p>

          {showSocials ? (
            <div className="flex items-center gap-3">
              {[
                { key: "instagram", href: socialLinks.instagram, Icon: InstagramIcon, label: "Instagram" },
                { key: "twitter", href: socialLinks.twitter, Icon: TwitterIcon, label: "Twitter" },
                { key: "linkedin", href: socialLinks.linkedin, Icon: LinkedinIcon, label: "LinkedIn" },
              ]
                .filter((item) => Boolean(item.href))
                .map(({ key, href, Icon, label }) => (
                  <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-black/5 transition-colors"
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.6} />
                  </a>
                ))}
            </div>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
