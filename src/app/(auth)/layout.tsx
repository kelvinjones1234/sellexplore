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
      {/* Mobile & Tablet Top Brand Mark */}
      <div className="lg:hidden px-4 pt-6 pb-2 flex items-center justify-center shrink-0">
        <Link
          href="/"
          aria-label="Riff Home"
          className="inline-flex items-center rounded-full p-1 active:scale-[0.96] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
        >
          <Image
            src="/favicon.png"
            alt="Riff"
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
        <main className="flex-1 min-w-0 flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
