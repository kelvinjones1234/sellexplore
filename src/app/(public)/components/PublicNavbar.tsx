"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MenuIcon, XIcon } from "@/src/components/icons";
import { navItems } from "../constants/nav";

const Logo: React.FC = () => (
  <Link
    href="/"
    className="inline-flex items-center gap-2 rounded-full py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
  >
    <Image
      src="/site-logo.ico"
      alt="sellexplore"
      width={26}
      height={26}
      className="rounded-[8px] shrink-0"
    />
    <span className="text-[15px] sm:text-[17px] font-semibold tracking-[-0.04em] text-ink">
      sellexplore<span className="text-[var(--color-brand-primary)]">.</span>
    </span>
  </Link>
);

interface MobileNavbarProps {
  isOpen: boolean;
  closeMenu: () => void;
}

const MobileNavbar: React.FC<MobileNavbarProps> = ({ isOpen, closeMenu }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Mobile navigation"
    className={`fixed inset-0 z-[70] md:hidden transition-opacity duration-200 ${
      isOpen
        ? "visible opacity-100"
        : "invisible opacity-0 pointer-events-none"
    }`}
  >
    <div
      className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
      onClick={closeMenu}
    />

    <div
      className={`absolute top-0 right-0 h-full w-72 max-w-[82vw] bg-[var(--color-pure-white)] border-l border-[var(--color-faint-border)] shadow-2xl transform transition-transform duration-200 ease-out flex flex-col ${
        isOpen ? "translate-x-0" : "translate-x-full"
      }`}
    >
      <div className="flex items-center justify-between h-14 px-4 border-b border-[var(--color-faint-border)] shrink-0">
        <span className="text-[13px] font-semibold tracking-[-0.017em] text-ink">
          Menu
        </span>
        <button
          type="button"
          onClick={closeMenu}
          aria-label="Close menu"
          className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-full hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[transform,background-color] cursor-pointer"
        >
          <XIcon
            className="w-5 h-5 text-ink"
            strokeWidth={1.5}
          />
        </button>
      </div>

      <nav className="flex-1 px-4 py-4 overflow-y-auto">
        <ul className="space-y-1">
          {navItems.map(({ label, href }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={closeMenu}
                className="flex items-center min-h-[44px] px-3 rounded-[14px] text-[14px] font-normal tracking-[-0.014em] text-ink hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[transform,background-color]"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-5 pt-4 border-t border-[var(--color-faint-border)] space-y-2">
          <Link
            href="/signup"
            onClick={closeMenu}
            className="btn-brand-pill min-h-[42px] w-full px-4 text-[13px] font-medium tracking-[-0.014em] inline-flex items-center justify-center active:scale-[0.96] transition-transform"
          >
            Get started for free
          </Link>
          <Link
            href="/signin"
            onClick={closeMenu}
            className="pill-control min-h-[42px] w-full px-4 text-[13px] font-medium tracking-[-0.014em] text-ink inline-flex items-center justify-center active:scale-[0.96] transition-transform"
          >
            Sign in
          </Link>
        </div>
      </nav>
    </div>
  </div>
);

const PublicNavbar: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const closeMenu = () => setIsMobileMenuOpen(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      <nav
        aria-label="Primary navigation"
        className="pill-control relative w-full max-w-[1160px] mx-auto px-3 sm:px-5 h-11 sm:h-14 flex items-center justify-between z-[60]"
      >
        <Logo />

        <div className="hidden md:flex items-center gap-7">
          {navItems.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className="text-[14px] font-normal tracking-[-0.014em] text-[var(--color-muted-gray)] hover:text-ink transition-colors"
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/signin"
            className="hidden md:inline-flex pill-control px-4 py-1.5 text-[13px] font-medium tracking-[-0.014em] text-ink hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[transform,background-color]"
          >
            Sign in
          </Link>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label="Open menu"
            className="md:hidden w-9 h-9 inline-flex items-center justify-center rounded-full text-ink hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[transform,background-color] cursor-pointer"
          >
            <MenuIcon className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>
      </nav>
      <MobileNavbar isOpen={isMobileMenuOpen} closeMenu={closeMenu} />
    </>
  );
};

export default PublicNavbar;
