"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import { MenuIcon, MoonIcon, SunIcon, XIcon } from "@/src/components/icons";
import { navItems } from "../constants/nav";

// ==========================================
// SHARED COMPONENTS
// ==========================================

const Logo: React.FC = () => (
  <Image src="/site-logo.ico" alt="sellexplore" width={30} height={30} />
);

const ThemeToggleButton: React.FC = () => {
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="p-2 w-[38px] h-[38px]" />;
  }

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-lg hover:text-[var(--color-brand-primary)] transition-colors"
      aria-label="Toggle theme"
    >
      {resolvedTheme === "dark" ? (
        <SunIcon width={22} height={22} />
      ) : (
        <MoonIcon width={22} height={22} />
      )}
    </button>
  );
};

// ==========================================
// DESKTOP NAVBAR
// ==========================================

interface DesktopNavbarProps {
  toggleMobileMenu: () => void;
}

const DesktopNavbar: React.FC<DesktopNavbarProps> = ({ toggleMobileMenu }) => (
  <div className="flex items-center justify-between w-full">
    {/* Logo */}
    <Logo />

    {/* Desktop Navigation */}
    <nav className="hidden md:flex items-center space-x-8">
      {navItems.map(({ label, href }) => (
        <Link
          key={href}
          href={href}
          className="hover:text-[var(--color-primary)] font-medium"
        >
          {label}
        </Link>
      ))}
    </nav>

    {/* Actions */}
    <div className="flex items-center space-x-4">
      <div className="hidden md:flex items-center space-x-4">
        <ThemeToggleButton />
      </div>
      <button
        onClick={toggleMobileMenu}
        className="md:hidden p-2 hover:text-[var(--color-brand-primary)] text-[var(--color-text-secondary)]"
      >
        <MenuIcon width={20} height={20} />
      </button>
    </div>
  </div>
);

// ==========================================
// MOBILE NAVBAR
// ==========================================

interface MobileNavbarProps {
  isOpen: boolean;
  toggleMenu: () => void;
}

const MobileNavbar: React.FC<MobileNavbarProps> = ({ isOpen, toggleMenu }) => (
  <div
    className={`fixed inset-0 transition-all duration-300 ${
      isOpen ? "visible opacity-100" : "invisible opacity-0"
    }`}
  >
    {/* Backdrop */}
    <div
      className="absolute inset-0 bg-black/50 dark:bg-black/70"
      onClick={toggleMenu}
    />

    {/* Mobile Menu */}
    <div
      className={`absolute top-0 right-0 h-full w-80 max-w-[85vw] bg-[var(--color-bg-primary)] shadow-2xl transform transition-transform duration-300 ${
        isOpen ? "translate-x-0" : "translate-x-full"
      }`}
    >
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between pt-[1.6rem] pb-3 px-5 border-b border-[var(--color-border-default)]">
          <h2 className="text-sm font-semibold text-[var(--color-text-secondary)]">
            Menu
          </h2>
          <button
            onClick={toggleMenu}
            className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
          >
            <XIcon
              width={20}
              height={20}
              className="text-[var(--color-text-secondary)]"
            />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-5 py-8">
          <ul className="space-y-6">
            {navItems.map(({ label, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="block font-medium text-sm text-[var(--color-text-secondary)] cursor-not-allowed"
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

// ==========================================
// MAIN NAVBAR EXPORT
// ==========================================

const PublicNavbar: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((prev) => !prev);
  };

  return (
    <>
      <header className="relative w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-full max-w-[1200px] mx-auto z-[60]">
        <div className="py-2 sm:py-4 md:py-6 container-padding">
          <DesktopNavbar toggleMobileMenu={toggleMobileMenu} />
        </div>
      </header>
      <MobileNavbar isOpen={isMobileMenuOpen} toggleMenu={toggleMobileMenu} />
    </>
  );
};

export default PublicNavbar;
