import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRightIcon } from "@/src/components/icons";
import FloatingNavHeader from "./components/floating-nav-header";
import GeneralFooter from "./components/general-footer";

export default function GeneralLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="surface-canvas font-inter min-h-screen flex flex-col overflow-x-clip">
      {/* Top Utility Banner */}
      <div className="relative z-40 h-9 sm:h-10 bg-black text-white w-full px-3 flex items-center justify-center shrink-0">
        <Link
          href="/signup"
          className="inline-flex items-center gap-1.5 text-white hover:opacity-85 transition-opacity"
        >
          <span className="text-[11px] sm:text-[12px] font-normal tracking-[-0.017em] leading-[1.2]">
            Launch your free store
          </span>
          <span className="hidden sm:inline text-[10px] sm:text-[11px] tracking-[-0.017em] text-white/70">
            Live in 5 minutes
          </span>
          <ArrowRightIcon className="w-3 h-3 shrink-0" strokeWidth={1.75} />
        </Link>
      </div>

      {/* Mobile & Tablet Top Brand Logo (desktop lg+ renders logo in left floating rail) */}
      <div className="lg:hidden px-3 sm:px-6 pt-3.5 pb-1 flex items-center justify-center shrink-0">
        <Link
          href="/"
          aria-label="SellExplore Home"
          className="inline-flex items-center gap-2 rounded-full py-0.5 active:scale-[0.96] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
        >
          <Image
            src="/favicon.png"
            alt="SellExplore"
            width={28}
            height={28}
            priority
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="text-[17px] font-semibold tracking-[-0.04em] text-ink">
            sellexplore<span className="text-[var(--color-brand-primary)]">.</span>
          </span>
        </Link>
      </div>

      {/* Responsive Floating Navigation Header + Shared Main Shell */}
      <div className="relative flex-1 lg:flex">
        <FloatingNavHeader />

        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 lg:pl-24">{children}</main>
          <GeneralFooter />
        </div>
      </div>
    </div>
  );
}
