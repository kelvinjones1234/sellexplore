import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { NOINDEX_ROBOTS, SITE_NAME } from "@/src/lib/seo/config";
import AuthFloatingNav from "./components/auth-floating-nav";

export const metadata: Metadata = {
  title: {
    default: "Account",
    template: `%s | ${SITE_NAME}`,
  },
  robots: NOINDEX_ROBOTS,
};

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="font-inter min-h-screen flex flex-col overflow-x-clip bg-[var(--color-warm-sand)] text-ink">
      {/* Top Utility Banner (mirrors landing GeneralLayout) */}
      <div className="relative z-40 h-9 sm:h-10 bg-black text-white w-full px-3 flex items-center justify-center shrink-0">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-white hover:opacity-85 transition-opacity"
        >
          <span className="text-[11px] sm:text-[12px] font-normal tracking-[-0.017em] leading-[1.2]">
            SellExplore
          </span>
          <span className="text-[10px] sm:text-[11px] tracking-[-0.017em] text-white/70">
            · Live storefront in 5 minutes
          </span>
        </Link>
      </div>

      {/* Mobile & Tablet Top Brand Anchor (matches landing hero band on < lg) */}
      <div className="lg:hidden bg-[var(--color-hero-dark-orange)] px-3 sm:px-6 pt-3.5 pb-1 flex items-center justify-center shrink-0">
        <Link
          href="/"
          aria-label="SellExplore Home"
          className="inline-flex items-center gap-2 rounded-full py-0.5 active:scale-[0.96] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Image
            src="/favicon.png"
            alt="SellExplore"
            width={28}
            height={28}
            priority
            className="w-7 h-7 object-contain shrink-0"
          />
        </Link>
      </div>

      {/* Minimal Floating Navigation + Auth Workspace */}
      <div className="relative flex-1 lg:flex">
        <AuthFloatingNav />
        <main className="flex-1 min-w-0 flex flex-col lg:pl-24">
          {children}
        </main>
      </div>
    </div>
  );
}
