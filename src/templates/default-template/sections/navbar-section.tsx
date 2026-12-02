"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  MenuIcon,
  SearchIcon,
  ShoppingCartIcon,
  XIcon,
} from "@/src/components/icons";
import { useOptionalCart } from "@/src/context/cart-context";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { useOptionalCartDrawer } from "@/src/storefront-core/cart-drawer-context";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

interface NavItem {
  label: string;
  href: string;
  disabled?: boolean;
}

const Logo: React.FC<{
  storeName: string;
  logoUrl?: string;
  isBuilder?: boolean;
  storeSlug?: string;
}> = ({ storeName, logoUrl, isBuilder = false, storeSlug }) => {
  const resolveHref = useStorefrontHref(storeSlug);
  const logoContent = logoUrl ? (
    <img
      src={logoUrl}
      alt={`${storeName} Logo`}
      className="h-10 max-h-[calc(var(--navbar-height,64px)-16px)] w-auto object-contain"
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  ) : (
    <span className="font-heading text-lg font-bold tracking-tight text-[var(--color-text-primary)]">
      {storeName}
    </span>
  );

  if (isBuilder) {
    return (
      <div className="flex items-center gap-2 cursor-default select-none">
        {logoContent}
      </div>
    );
  }

  return (
    <Link href={resolveHref("/")} className="flex items-center gap-2 cursor-pointer">
      {logoContent}
    </Link>
  );
};

const CartButton: React.FC<{ count?: number }> = ({ count = 0 }) => {
  const cartDrawer = useOptionalCartDrawer();
  return (
    <button
      type="button"
      onClick={() => cartDrawer?.openCart()}
      className="relative p-2 ml-1 rounded-lg hover:text-[var(--color-brand-primary)] text-[var(--color-text-secondary)] transition-colors cursor-pointer"
      aria-label="Open cart"
    >
      <ShoppingCartIcon className="w-5 h-5" />
      {count > 0 && (
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-[var(--color-brand-secondary)] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
          {count}
        </span>
      )}
    </button>
  );
};

const MobileNavbar: React.FC<{
  isOpen: boolean;
  toggleMenu: () => void;
  navItems: NavItem[];
  storeSlug?: string;
}> = ({ isOpen, toggleMenu, navItems, storeSlug }) => {
  const resolveHref = useStorefrontHref(storeSlug);
  return (
    <div
      className={`fixed z-[999] inset-0 transition-all duration-300 ${
        isOpen ? "visible opacity-100" : "invisible opacity-0"
      }`}
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={toggleMenu}
      />
      <div
        className={`absolute top-0 right-0 h-full w-80 max-w-[85vw] bg-[var(--color-bg-surface)] border-l border-[var(--color-border-default)] shadow-2xl transform transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between pt-[1.6rem] pb-3 px-5 border-b border-[var(--color-border-strong)]">
            <h2 className="text-sm text-[var(--color-text-secondary)] font-semibold">
              Navigation
            </h2>
            <button
              type="button"
              onClick={toggleMenu}
              className="p-1.5 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
            >
              <XIcon className="text-[var(--color-text-secondary)] w-[18px] h-[18px]" />
            </button>
          </div>
          <nav className="flex-1 px-5 py-8 overflow-y-auto">
            <ul className="space-y-5">
              {navItems.map(({ label, href, disabled }) => (
                <li key={href}>
                  <Link
                    href={resolveHref(href)}
                    aria-disabled={disabled ? "true" : "false"}
                    onClick={(e) => {
                      if (disabled) e.preventDefault();
                      else toggleMenu();
                    }}
                    className={`block font-semibold text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] transition-colors ${
                      disabled ? "opacity-40 cursor-not-allowed" : ""
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </div>
  );
};

const Nav: React.FC<{
  storeName: string;
  logoUrl?: string;
  toggleMobileMenu: () => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (val: boolean) => void;
  navItems: NavItem[];
  cartCount: number;
  isBuilder?: boolean;
  storeSlug?: string;
}> = ({
  storeName,
  logoUrl,
  toggleMobileMenu,
  isSearchOpen,
  setIsSearchOpen,
  navItems,
  cartCount,
  isBuilder = false,
  storeSlug,
}) => {
  const searchRef = useRef<HTMLDivElement>(null);
  const resolveHref = useStorefrontHref(storeSlug);

  return (
    <div
      className="relative flex items-center justify-between w-full px-4 @sm:px-6"
      style={{ height: "var(--navbar-height, 64px)" }}
    >
      <div
        aria-hidden={isSearchOpen || undefined}
        className={`flex-shrink-0 transition-opacity duration-150 ${
          isSearchOpen ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <Logo
          storeName={storeName}
          logoUrl={logoUrl}
          isBuilder={isBuilder}
          storeSlug={storeSlug}
        />
      </div>

      <nav
        aria-hidden={isSearchOpen || undefined}
        className={`hidden @md:flex flex-1 text-[var(--color-text-secondary)] justify-center space-x-8 transition-opacity duration-150 ${
          isSearchOpen ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        {navItems.map(({ label, href }, idx) =>
          isBuilder ? (
            <span
              key={`${href}-${idx}`}
              className="font-medium text-sm cursor-default select-none"
            >
              {label}
            </span>
          ) : (
            <Link
              key={`${href}-${idx}`}
              href={resolveHref(href)}
              className="hover:text-[var(--color-brand-primary)] font-medium text-sm transition-colors"
            >
              {label}
            </Link>
          ),
        )}
      </nav>

      <div
        className={`flex items-center flex-shrink-0 transition-[opacity,transform] duration-150 ${
          isSearchOpen
            ? "opacity-0 pointer-events-none translate-x-4"
            : "opacity-100 translate-x-0"
        }`}
      >
        {isBuilder ? (
          <>
            <span
              aria-hidden="true"
              className="p-2 rounded-lg text-[var(--color-text-secondary)] cursor-default select-none"
            >
              <SearchIcon className="w-5 h-5" />
            </span>

            <span
              aria-hidden="true"
              className="relative p-2 ml-1 rounded-lg text-[var(--color-text-secondary)] cursor-default select-none"
            >
              <ShoppingCartIcon className="w-5 h-5" />
            </span>

            <span
              aria-hidden="true"
              className="@md:hidden ml-1 p-2 text-[var(--color-text-secondary)] rounded-lg cursor-default select-none"
            >
              <MenuIcon className="w-5 h-5" />
            </span>
          </>
        ) : (
          <>
            <button
              type="button"
              aria-label="Open search"
              onClick={() => setIsSearchOpen(true)}
              className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] transition-colors"
            >
              <SearchIcon className="w-5 h-5" />
            </button>

            <CartButton count={cartCount} />

            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={toggleMobileMenu}
              className="@md:hidden ml-1 p-2 text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] rounded-lg transition-colors"
            >
              <MenuIcon className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {!isBuilder && isSearchOpen && (
        <div
          ref={searchRef}
          className="absolute inset-0 z-50 flex items-center bg-white rounded-full px-4 @sm:px-6"
        >
          <div className="flex items-center w-full gap-2">
            <SearchIcon className="text-[var(--color-text-muted)] shrink-0 w-[18px] h-[18px]" />
            <input
              type="text"
              placeholder="Search products..."
              aria-label="Search products"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsSearchOpen(false);
                }
              }}
              onBlur={() => setTimeout(() => setIsSearchOpen(false), 150)}
              className="w-full bg-transparent border-none outline-none text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] py-2"
            />
            <button
              type="button"
              aria-label="Close search"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setIsSearchOpen(false)}
              className="p-1.5 rounded-full text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
            >
              <XIcon className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export function HeaderNavbarSection({
  sectionId,
  scope,
  storeData,
  storeSlug,
  navigation,
  isDesignMode,
}: OS2SectionRenderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const cartCtx = useOptionalCart();
  const { selectedTarget, hoveredTarget, onSelectTarget, onHoverTarget } =
    useOS2Editor();

  const cartCount = isDesignMode ? 0 : (cartCtx?.getCartItemCount() ?? 0);
  const storeName = storeData.store_name || "My Store";
  const logoUrl = storeData.logo || undefined;
  const navItems: NavItem[] =
    navigation.length > 0
      ? navigation
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const isSelected =
    isDesignMode &&
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId;
  const isHovered =
    isDesignMode &&
    hoveredTarget?.scope === scope &&
    hoveredTarget?.sectionId === sectionId;

  const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev);

  return (
    <>
      <div
        className="fixed left-0 w-full z-50 flex justify-center px-4 @md:px-8 pointer-events-none @container"
        style={{ top: "var(--preview-banner-height, 0px)" }}
      >
        <header
          data-section-id={sectionId}
          onMouseEnter={
            isDesignMode ? () => onHoverTarget?.({ scope, sectionId }) : undefined
          }
          onMouseLeave={
            isDesignMode ? () => onHoverTarget?.(null) : undefined
          }
          onClick={
            isDesignMode
              ? (e) => {
                  e.stopPropagation();
                  onSelectTarget?.({ scope, sectionId });
                }
              : undefined
          }
          className={`w-full mt-4 @md:mt-6 bg-white backdrop-blur-md border border-[#e5e7eb] rounded-full overflow-hidden max-w-[var(--layout-frame-width)] transition-[box-shadow] shadow-sm pointer-events-auto ${
            isDesignMode
              ? isSelected
                ? "ring-2 ring-[#BC5633] ring-inset cursor-pointer"
                : isHovered
                  ? "ring-1 ring-[#BC5633]/60 ring-inset cursor-pointer"
                  : "hover:ring-1 hover:ring-[#BC5633]/60 cursor-pointer"
              : ""
          }`}
        >
          <Nav
            storeName={storeName}
            logoUrl={logoUrl}
            toggleMobileMenu={toggleMobileMenu}
            isSearchOpen={isSearchOpen}
            setIsSearchOpen={setIsSearchOpen}
            navItems={navItems}
            cartCount={cartCount}
            isBuilder={isDesignMode}
            storeSlug={storeSlug}
          />
        </header>
      </div>
      {!isDesignMode && (
        <MobileNavbar
          isOpen={isMobileMenuOpen}
          toggleMenu={toggleMobileMenu}
          navItems={navItems}
          storeSlug={storeSlug}
        />
      )}
    </>
  );
}
