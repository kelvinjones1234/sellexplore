"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { MenuIcon, SearchIcon, ShoppingCartIcon, XIcon } from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";

// ── TYPES & INTERFACES ──
interface NavItem {
  label: string;
  href: string;
  disabled?: boolean;
}

interface MobileNavbarProps {
  isOpen: boolean;
  toggleMenu: () => void;
  navItems: NavItem[];
}

interface NavProps {
  toggleMobileMenu: () => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (val: boolean) => void;
  navItems: NavItem[];
}

// ── 1. LOGO COMPONENT ──
export const Logo: React.FC = () => {
  const storeLogo = useBuilderStore((state) => state.storeInfo.logo);

  return (
    <div className="flex items-center gap-2 cursor-pointer">
      {storeLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={storeLogo}
          alt="Store Logo"
          className="w-10 h-10 object-contain rounded-md"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <Image
          src="/site-logo.ico"
          alt="Store Logo"
          width={40}
          height={40}
          className="object-contain rounded-md"
          priority
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
    </div>
  );
};

// ── 2. CART BUTTON ──
export const CartButton: React.FC<{ count?: number }> = ({ count = 0 }) => {
  return (
    <button
      className="relative p-2 ml-1 rounded-lg hover:text-[var(--color-brand-primary)] text-[#4b5563] transition-colors"
      aria-label="Toggle cart"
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
const MobileNavbar: React.FC<MobileNavbarProps> = ({
  isOpen,
  toggleMenu,
  navItems,
}) => (
  <div
    className={`fixed z-[999] inset-0 transition-all duration-300 ${
      isOpen ? "visible opacity-100" : "invisible opacity-0"
    }`}
  >
    {/* Backdrop */}
    <div
      className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      onClick={toggleMenu}
    />

    {/* Mobile Menu Slide-out */}
    <div
      className={`absolute top-0 right-0 h-full w-80 max-w-[85vw] bg-[#f8fbfd] border-l border-[#e5e7eb] shadow-2xl transform transition-transform duration-300 ${
        isOpen ? "translate-x-0" : "translate-x-full"
      }`}
    >
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between pt-[1.6rem] pb-3 px-5 border-b border-[#d1d5db]">
          <h2 className="text-sm text-[#4b5563] font-semibold">Navigation</h2>
          <button
            onClick={toggleMenu}
            className="p-1.5 rounded-full border border-[#d1d5db] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] transition"
          >
            <XIcon className="text-current w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Links */}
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
                  className={`block font-semibold text-sm text-[#4b5563] hover:text-[var(--color-brand-primary)] transition-colors ${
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
const Nav: React.FC<NavProps> = ({
  toggleMobileMenu,
  isSearchOpen,
  setIsSearchOpen,
  navItems,
}) => {
  const searchRef = useRef<HTMLDivElement>(null);

  return (
    <div className="relative flex items-center py-8 justify-between w-full h-14 px-4 @sm:px-6">
      <div className="flex-shrink-0">
        <Logo />
      </div>

      {/* Main Desktop Links */}
      <nav className="hidden @md:flex flex-1 text-[#4b5563] justify-center space-x-8">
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

      {/* Action Utilities */}
      <div
        className={`flex items-center flex-shrink-0 transition-all duration-200 ${
          isSearchOpen
            ? "opacity-0 pointer-events-none translate-x-4"
            : "opacity-100 translate-x-0"
        }`}
      >
        <button
          onClick={() => setIsSearchOpen(true)}
          className="p-2 rounded-lg text-[#4b5563] hover:text-[var(--color-brand-primary)] transition-colors"
        >
          <SearchIcon className="w-5 h-5" />
        </button>

        <CartButton count={3} />

        {/* Hamburger Menu */}
        <button
          onClick={toggleMobileMenu}
          className="@md:hidden ml-1 p-2 text-[#4b5563] hover:text-[var(--color-brand-primary)] rounded-lg transition-colors"
        >
          <MenuIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Real-time Inline Search Bar Overlay */}
      {isSearchOpen && (
        <div
          ref={searchRef}
          className="absolute inset-y-0 right-4 left-4 @sm:right-6 @sm:left-6 flex items-center bg-[#f8fbfd] z-50"
        >
          <div className="flex items-center w-full gap-2">
            <SearchIcon className="text-[#9ca3af] shrink-0 w-[18px] h-[18px]" />
            <input
              type="text"
              placeholder="Search products..."
              autoFocus
              // ── ADDED: Automatically close the search when clicking away (with slight delay for buttons) ──
              onBlur={() => setTimeout(() => setIsSearchOpen(false), 150)}
              className="w-full bg-transparent border-none outline-none text-sm text-[#1f2937] placeholder-[#9ca3af] py-2"
            />
            <button
              onClick={() => setIsSearchOpen(false)}
              className="p-1 rounded-lg text-[#4b5563] hover:text-[var(--color-brand-primary)]"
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
export default function NavbarCanvas() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const navItems = useBuilderStore((state) => state.navigation);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((prev) => !prev);
  };

  return (
    <>
      {/* 
        ── ADDED: Wrapper and Margins ── 
        The top margin (mt-4) pushes it down slightly so it floats.
        w-[calc(100%-2rem)] ensures it doesn't touch the screen edges on mobile.
      */}
      <div className="absolute top-0 w-full z-50 flex justify-center px-4 pt-4 @md:pt-6">
        <header className="w-full bg-white backdrop-blur-md border border-[#e5e7eb] rounded-full max-w-[1200px] transition-shadow">
          <Nav
            toggleMobileMenu={toggleMobileMenu}
            isSearchOpen={isSearchOpen}
            setIsSearchOpen={setIsSearchOpen}
            navItems={navItems}
          />
        </header>
      </div>

      {/* Render Mobile Drawer Menu */}
      <MobileNavbar
        isOpen={isMobileMenuOpen}
        toggleMenu={toggleMobileMenu}
        navItems={navItems}
      />
    </>
  );
}
