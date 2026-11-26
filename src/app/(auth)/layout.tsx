import React from "react";
import Link from "next/link";
import Image from "next/image";
import AuthFloatingNav from "./components/auth-floating-nav";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="surface-canvas font-inter min-h-screen flex flex-col overflow-x-clip">
      {/* Mobile & Tablet Top Brand Anchor (desktop lg+ renders logo in left floating rail) */}
      <div className="lg:hidden px-3 sm:px-6 pt-4 pb-1 flex items-center justify-center shrink-0">
        <Link
          href="/"
          aria-label="SellExplore Home"
          className="inline-flex items-center gap-2 rounded-full py-1 px-2 active:scale-[0.96] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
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

      {/* Minimal Floating Navigation + Auth Workspace */}
      <div className="relative flex-1 lg:flex">
        <AuthFloatingNav />
        <main className="flex-1 min-w-0 flex flex-col lg:pl-20">{children}</main>
      </div>
    </div>
  );
}
