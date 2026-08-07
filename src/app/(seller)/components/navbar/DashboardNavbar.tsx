"use client";

import React, { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { MenuIcon, MoonIcon, SunIcon } from "@/src/components/icons";
import MobileNavbar from "./DashboardMobileMenu";
import { getStoreUrl } from "@/src/lib/site";

interface DashboardNavbarProps {
  storeName?: string | null;
  storeLogo?: string | null;
}

const DashboardNavbar = ({ storeName, storeLogo }: DashboardNavbarProps) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false); // ✅ Added mounted state

  const { theme, setTheme } = useTheme();

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((prev) => !prev);
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  // ✅ Set mounted to true once the browser has loaded
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="p-2 items-center justify-between">
      {/* Desktop Actions */}
      <div className="flex items-center justify-between w-full">
        <div className="flex gap-x-4">
          {/* Mobile menu toggle button */}
          <button
            className="md:hidden hover:text-[var(--color-primary-hover)]"
            onClick={toggleMobileMenu}
          >
            <MenuIcon />
          </button>
          <div className="flex items-center space-x-4 font-medium">
            Vendor Dashboard
          </div>
        </div>

        <div className="flex gap-x-4 items-center">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:text-[var(--color-primary-hover)] transition-colors flex items-center justify-center w-[38px] h-[38px]"
          >
            {/* ✅ Only render the icons if the component has mounted in the browser */}
            {mounted ? (
              theme === "light" || theme === "system" ? (
                <MoonIcon width={22} height={22} />
              ) : (
                <SunIcon width={22} height={22} />
              )
            ) : (
              // Invisible placeholder to prevent the button from changing size during hydration
              <span className="w-[22px] h-[22px] block"></span>
            )}
          </button>

          {storeName && (
            <Link
              href={getStoreUrl(storeName)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <div className="relative py-1 px-3 bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[clamp(.65rem,1.5vw,.8rem)] text-[var(--color-on-brand)] rounded-md transition-colors">
                Visit Site
              </div>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile navbar overlay */}
      <MobileNavbar
        isOpen={isMobileMenuOpen}
        toggleMenu={toggleMobileMenu}
        storeName={storeName}
        storeLogo={storeLogo}
      />
    </div>
  );
};

export default DashboardNavbar;
