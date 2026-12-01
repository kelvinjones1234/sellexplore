"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "@/src/components/icons";
import { SellerNavContent, SellerStoreHeader } from "../desktop-sidebar";
import LogoutButton from "../log-out-button";

interface MobileNavbarProps {
  isOpen: boolean;
  toggleMenu: () => void;
  storeName?: string | null;
  storeLogo?: string | null;
}

const subscribeHydration = () => () => {};

const MobileNavbar: React.FC<MobileNavbarProps> = ({
  isOpen,
  toggleMenu,
  storeName,
  storeLogo,
}) => {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        toggleMenu();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, toggleMenu]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isHydrated) {
    return null;
  }

  return createPortal(
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-[100] md:hidden transition-[opacity,visibility] duration-200 ${
        isOpen ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
      }`}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/35 backdrop-blur-[1px] touch-none"
        onClick={toggleMenu}
      />

      {/* Mobile Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Dashboard navigation"
        className={`relative h-[100dvh] w-72 max-w-[85vw] bg-[var(--dash-surface)] border-r border-[var(--dash-border)] shadow-[var(--shadow-lg)] transform transition-transform duration-200 ease-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-3 py-3 border-b border-[var(--dash-border)] shrink-0">
            <SellerStoreHeader storeName={storeName} storeLogo={storeLogo} />

            <button
              type="button"
              onClick={toggleMenu}
              aria-label="Close navigation menu"
              className="inline-flex items-center justify-center w-11 h-11 rounded-[10px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
            >
              <XIcon className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>

          {/* Navigation Links */}
          <SellerNavContent
            minTapTarget
            onNavigate={toggleMenu}
            ariaLabel="Mobile seller navigation"
          />

          {/* Logout Button at Bottom */}
          <div className="p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] border-t border-[var(--dash-border)] shrink-0">
            <LogoutButton />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default MobileNavbar;
