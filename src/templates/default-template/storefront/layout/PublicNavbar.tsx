"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { MenuIcon, SearchIcon, ShoppingCartIcon, XIcon } from "@/src/components/icons";
import { useCart } from "@/src/context/CartContext";
import { useCartDrawer } from "../sections/CartDrawerContext";

// ── TYPES & INTERFACES ──
export interface NavItem {
  label: string;
  href: string;
  disabled?: boolean;
}
 
interface StorefrontNavbarProps { 
  storeName: string;
  logoUrl?: string;
  navItems?: NavItem[];
}

// ── 1. LOGO COMPONENT ──
const Logo: React.FC<{ storeName: string; logoUrl?: string }> = ({
  storeName,
  logoUrl,
}) => {
  return (
    <Link href="/" className="flex items-center gap-2 cursor-pointer">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={`${storeName} Logo`}
          className="h-10 w-auto object-contain rounded-md"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <span className="font-heading text-lg font-bold tracking-tight text-[var(--color-text-primary)]">
          {storeName}
        </span>
      )}
    </Link>
  );
};

// ── 2. CART BUTTON ──
const CartButton: React.FC<{ count?: number }> = ({ count = 0 }) => {
  const { openCart } = useCartDrawer();
  return (
    <button
      onClick={openCart}
      className="relative p-2 ml-1 rounded-lg hover:text-[var(--color-brand-primary)] text-[var(--color-text-secondary)] transition-colors"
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

// ── 3. MOBILE DRAWER COMPONENT ──
const MobileNavbar: React.FC<{
  isOpen: boolean;
  toggleMenu: () => void;
  navItems: NavItem[];
}> = ({ isOpen, toggleMenu, navItems }) => (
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
                  href={href}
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

// ── 4. DESKTOP NAVIGATION BAR ──
const Nav: React.FC<{
  storeName: string;
  logoUrl?: string;
  toggleMobileMenu: () => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (val: boolean) => void;
  navItems: NavItem[];
  cartCount: number;
}> = ({
  storeName,
  logoUrl,
  toggleMobileMenu,
  isSearchOpen,
  setIsSearchOpen,
  navItems,
  cartCount,
}) => {
  const searchRef = useRef<HTMLDivElement>(null);

  return (
    <div className="relative flex items-center justify-between w-full h-14 px-4 @sm:px-6 py-10">
      <div className="flex-shrink-0">
        <Logo storeName={storeName} logoUrl={logoUrl} />
      </div>

      <nav className="hidden @md:flex flex-1 text-[var(--color-text-secondary)] justify-center space-x-8">
        {navItems.map(({ label, href }) => (
          <Link
            key={href}
            href={href}
            className="hover:text-[var(--color-brand-primary)] font-medium text-sm transition-colors"
          >
            {label}
          </Link>
        ))}
      </nav>

      <div
        className={`flex items-center flex-shrink-0 transition-all duration-200 ${
          isSearchOpen
            ? "opacity-0 pointer-events-none translate-x-4"
            : "opacity-100 translate-x-0"
        }`}
      >
        <button
          onClick={() => setIsSearchOpen(true)}
          className="p-2 rounded-lg text-[var(--color-text-secondary)]  hover:text-[var(--color-brand-primary)] transition-colors"
        >
          <SearchIcon className="w-5 h-5" />
        </button>

        <CartButton count={cartCount} />

        <button
          onClick={toggleMobileMenu}
          className="@md:hidden ml-1 p-2 text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] rounded-lg transition-colors"
        >
          <MenuIcon className="w-5 h-5" />
        </button>
      </div>

      {isSearchOpen && (
        <div
          ref={searchRef}
          className="absolute inset-y-0 right-4 left-4 @sm:right-6 @sm:left-6 flex items-center bg-[var(--color-bg-surface)] z-50 rounded-full px-2"
        >
          <div className="flex items-center w-full gap-2">
            <SearchIcon
              className="text-[var(--color-text-muted)] shrink-0 w-[18px] h-[18px]"
            />
            <input
              type="text"
              placeholder="Search products..."
              autoFocus
              onBlur={() => setTimeout(() => setIsSearchOpen(false), 150)}
              className="w-full bg-transparent border-none outline-none text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] py-2"
            />
            <button
              onClick={() => setIsSearchOpen(false)}
              className="p-1 rounded-lg text-[var(--color-text-secondary)]"
            >
              <XIcon className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
 
// ── 5. MAIN EXPORT COMPONENT ──
export default function PublicNavbar({
  storeName,
  logoUrl,
  navItems = [
    { label: "Home", href: "/" },
    { label: "Categories", href: "/categories" },
    { label: "About", href: "/about" },
  ],
}: StorefrontNavbarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const { getCartItemCount } = useCart();
  const cartCount = getCartItemCount();

  const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev);

  return (
    <>
      {/* Changed `sticky` to `fixed left-0` and removed `h-0 -mb-2` */}
      <div className="fixed top-0 left-0 w-full z-50 flex justify-center px-4 @md:px-8 pointer-events-none @container">
        <header className="w-full mt-4 @md:mt-6 bg-white backdrop-blur-md border border-[#e5e7eb] rounded-full max-w-[var(--layout-frame-width)] transition-shadow shadow-sm pointer-events-auto">
          <Nav
            storeName={storeName}
            logoUrl={logoUrl}
            toggleMobileMenu={toggleMobileMenu}
            isSearchOpen={isSearchOpen}
            setIsSearchOpen={setIsSearchOpen}
            navItems={navItems}
            cartCount={cartCount}
          />
        </header>
      </div>
      <MobileNavbar
        isOpen={isMobileMenuOpen}
        toggleMenu={toggleMobileMenu}
        navItems={navItems}
      />
    </>
  );
}