"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOutIcon, MenuIcon, XIcon } from "@/src/components/icons";
import type { AdminActor } from "@/src/lib/admin/auth";
import AdminRoleBadge from "./admin-role-badge";
import {
  AdminBrandHeader,
  AdminNavContent,
  getAdminRouteTitle,
} from "./admin-sidebar";

const subscribeHydration = () => () => {};

interface AdminShellProps {
  actor: AdminActor;
  children: React.ReactNode;
}

export default function AdminShell({ actor, children }: AdminShellProps) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const pageTitle = getAdminRouteTitle(pathname);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileMenuOpen]);

  return (
    <div className="dash-shell flex h-screen overflow-hidden">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex w-[240px] shrink-0 bg-[var(--dash-surface)] border-r border-[var(--dash-border)]">
        <aside className="flex flex-col h-full w-full bg-[var(--dash-surface)]">
          <div className="px-3 pt-4 pb-3 border-b border-[var(--dash-border)] shrink-0">
            <AdminBrandHeader />
          </div>
          <AdminNavContent role={actor.role} />
        </aside>
      </div>

      {/* Main Column */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[var(--dash-canvas)]">
        <header className="relative z-30 h-14 px-3 sm:px-6 bg-[var(--dash-surface)] border-b border-[var(--dash-border)] shrink-0 flex items-center justify-between gap-3">
          {/* Left: Mobile drawer button + contextual route title */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label="Open admin navigation menu"
              aria-expanded={isMobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 -ml-1.5 rounded-[10px] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
            >
              <MenuIcon className="w-5 h-5" strokeWidth={1.6} />
            </button>

            <span className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] truncate">
              {pageTitle}
            </span>
          </div>

          {/* Right: Admin identity + role badge + sign-out button */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
            <div className="hidden sm:flex flex-col items-end min-w-0 max-w-[180px]">
              <span className="text-[13px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate w-full text-right">
                {actor.name}
              </span>
              <span className="text-[11px] text-[var(--dash-ink-tertiary)] truncate w-full text-right">
                {actor.email}
              </span>
            </div>

            <AdminRoleBadge role={actor.role} />

            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/signin" })}
              aria-label="Sign out"
              className="dash-btn-secondary inline-flex items-center gap-1.5 h-8 px-3 text-[12.5px] shrink-0"
            >
              <LogOutIcon
                className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]"
                strokeWidth={1.75}
              />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto">
          <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 space-y-4 md:space-y-5">
            {children}
          </div>
        </div>
      </main>

      {/* Mobile Navigation Drawer */}
      {isHydrated &&
        createPortal(
          <div
            aria-hidden={!isMobileMenuOpen}
            className={`fixed inset-0 z-[100] md:hidden transition-[opacity,visibility] duration-200 ${
              isMobileMenuOpen
                ? "visible opacity-100"
                : "invisible opacity-0 pointer-events-none"
            }`}
          >
            <div
              className="absolute inset-0 bg-black/35 backdrop-blur-[1px] touch-none"
              onClick={() => setIsMobileMenuOpen(false)}
            />

            <div
              role="dialog"
              aria-modal="true"
              aria-label="Admin navigation"
              className={`relative h-[100dvh] w-72 max-w-[85vw] bg-[var(--dash-surface)] border-r border-[var(--dash-border)] shadow-[var(--shadow-lg)] transform transition-transform duration-200 ease-out ${
                isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
              }`}
            >
              <div className="flex flex-col h-full">
                <div className="flex items-center justify-between gap-2 px-3 py-3 border-b border-[var(--dash-border)] shrink-0">
                  <AdminBrandHeader />

                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex items-center justify-center w-11 h-11 rounded-[10px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                  >
                    <XIcon className="w-5 h-5" strokeWidth={1.6} />
                  </button>
                </div>

                <div className="px-4 py-2.5 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                      {actor.name}
                    </p>
                    <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                      {actor.email}
                    </p>
                  </div>
                  <AdminRoleBadge role={actor.role} />
                </div>

                <AdminNavContent
                  role={actor.role}
                  minTapTarget
                  onNavigate={() => setIsMobileMenuOpen(false)}
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
