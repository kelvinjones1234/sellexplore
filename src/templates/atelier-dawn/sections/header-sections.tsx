"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MenuIcon, ShoppingCartIcon, XIcon } from "@/src/components/icons";
import { useOptionalCart } from "@/src/context/cart-context";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { useOptionalCartDrawer } from "@/src/storefront-core/cart-drawer-context";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

export function AnnouncementBarSection({ settings }: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref();
  const text =
    typeof settings.text === "string" && settings.text.trim()
      ? settings.text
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

  const content = (
    <span className="text-[11px] sm:text-xs font-medium tracking-[-0.01em] truncate">
      {text}
    </span>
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
          {content}
        </Link>
      ) : (
        content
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
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const cart = useOptionalCart();
  const cartDrawer = useOptionalCartDrawer();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sticky = settings.sticky !== false;
  const showLogo = settings.showLogo !== false;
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

  return (
    <header
      className={`${sticky ? "sticky top-[var(--preview-banner-height,0px)] z-30" : "relative z-20"} w-full border-b border-black/10 backdrop-blur-md`}
      style={{
        backgroundColor: "var(--brand-bg, #ffffff)",
        color: "var(--brand-text, #0f0e0d)",
      }}
    >
      <div
        className="mx-auto px-3 sm:px-6 flex items-center justify-between gap-4"
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          minHeight: "var(--navbar-height, 64px)",
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className="md:hidden w-10 h-10 -ml-1.5 rounded-full inline-flex items-center justify-center hover:bg-black/5 active:scale-[0.96] transition-transform"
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
                alt={storeName}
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

        <nav className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <Link
              key={`${item.label}-${item.href}`}
              href={resolveHref(item.href)}
              onClick={(e) => handleNavClick(e, item.href)}
              className="text-sm font-medium opacity-80 hover:opacity-100 transition-opacity"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {showCartButton ? (
          <button
            type="button"
            onClick={() => {
              if (!isDesignMode) {
                cartDrawer?.openCart();
              }
            }}
            aria-label="Open cart"
            className="inline-flex items-center gap-2 h-10 px-3.5 text-xs font-semibold text-white active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 cursor-pointer shrink-0"
            style={{
              backgroundColor: "var(--brand-primary, #bc5633)",
              borderRadius: "var(--brand-radius, 0.75rem)",
            }}
          >
            <ShoppingCartIcon className="w-4 h-4" strokeWidth={1.75} />
            <span className="tabular-nums">{count}</span>
          </button>
        ) : (
          <span className="w-4" />
        )}
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-black/10 px-3 py-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={`mob-${item.label}-${item.href}`}
              href={resolveHref(item.href)}
              onClick={(e) => handleNavClick(e, item.href)}
              className="flex items-center h-11 px-3 rounded-xl text-sm font-medium hover:bg-black/5"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
