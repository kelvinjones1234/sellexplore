"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ExploreGridIcon, HomeIcon, UserIcon } from "@/src/components/icons";

function TooltipPill({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none hidden lg:inline-flex items-center whitespace-nowrap absolute left-[64px] top-1/2 -translate-y-1/2 rounded-full bg-black text-white px-2.5 py-1 text-[11px] font-medium tracking-[-0.017em] shadow-[var(--shadow-pill)] opacity-0 translate-x-[-4px] transition-[opacity,transform] duration-150 ease-out group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0"
    >
      {label}
    </span>
  );
}

const navItemWrapperClass =
  "group relative isolate flex shrink-0 items-center justify-center max-sm:flex-1 max-sm:min-h-[58px] sm:h-[56px] sm:w-[56px] [&>:is(a,button)]:size-full [&>:is(a,button)]:rounded-full [&>:is(a,button)]:p-0 [&>:is(a,button)]:transition-[transform,color] [&>:is(a,button)]:duration-150 [&>:is(a,button)]:active:scale-[0.96] [&>:is(a,button):focus-visible]:outline-2 [&>:is(a,button):focus-visible]:-outline-offset-4 [&>:is(a,button):focus-visible]:outline-[var(--color-brand-primary)]";

export default function AuthFloatingNav() {
  const pathname = usePathname();

  const isHome = pathname === "/";
  const isExplore = pathname === "/explore";
  const isAccount =
    pathname === "/signin" ||
    pathname === "/signup" ||
    pathname.startsWith("/password-recovery");

  const items = [
    {
      key: "home",
      href: "/",
      label: "Home",
      tooltip: "Home",
      active: isHome,
      testId: "AuthNavLink-Home",
      icon: (
        <HomeIcon
          className="size-5 sm:size-6 text-inherit shrink-0"
          aria-hidden="true"
        />
      ),
    },
    {
      key: "explore",
      href: "/explore",
      label: "Explore",
      tooltip: "Explore",
      active: isExplore,
      testId: "AuthNavLink-Explore",
      icon: (
        <ExploreGridIcon
          className="size-5 sm:size-6 text-inherit shrink-0"
          aria-hidden="true"
        />
      ),
    },
    {
      key: "account",
      href: "/signin",
      label: "Account",
      tooltip: "Account",
      active: isAccount,
      testId: "AuthNavLink-Account",
      icon: (
        <UserIcon
          className="size-5 sm:size-6 text-inherit shrink-0"
          aria-hidden="true"
        />
      ),
    },
  ];

  return (
    <div className="lg:sticky lg:top-0 lg:z-50 lg:h-screen lg:w-0 lg:overflow-visible lg:shrink-0">
      <header
        data-testid="AuthHeaderWrapper"
        className="pointer-events-none fixed bottom-0 z-50 flex items-center justify-center max-lg:inset-x-0 max-sm:rounded-t-[28px] max-sm:bg-white/95 max-sm:backdrop-blur-md max-sm:pb-[env(safe-area-inset-bottom)] max-sm:shadow-[0_-4px_24px_rgba(0,0,0,0.12)] max-sm:ring-1 max-sm:ring-black/[0.04] sm:bottom-[max(16px,env(safe-area-inset-bottom))] lg:static lg:h-full lg:w-[96px] lg:flex-col lg:items-start lg:justify-start lg:gap-4 lg:overflow-visible lg:p-5"
      >
        {/* Top Brand Mark (desktop lg+ only) */}
        <div className="flex flex-1 max-lg:hidden">
          <Link
            href="/"
            aria-label="SellExplore Home"
            className="group pointer-events-auto block size-14 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            <span className="grid size-full place-items-center rounded-[inherit]">
              <Image
                src="/favicon.png"
                alt="SellExplore"
                width={32}
                height={32}
                priority
                className="w-8 h-8 object-contain transition-transform duration-200 group-hover:scale-105"
              />
            </span>
          </Link>
        </div>

        {/* Middle Minimal Floating Pill / Mobile Dock */}
        <div className="flex flex-1 items-center sm:justify-center">
          <nav
            aria-label="Authentication navigation"
            className="pointer-events-auto flex shrink-0 items-center rounded-full max-sm:flex-1 max-sm:px-2 max-sm:py-1 sm:bg-white/80 sm:shadow-[0_4px_24px_rgba(0,0,0,0.12),inset_0_0_8px_1px_rgba(255,255,255,0.9)] sm:ring-1 sm:ring-black/[0.04] sm:backdrop-blur-md lg:flex-col"
          >
            {items.map((item) => (
              <div key={item.key} className={navItemWrapperClass}>
                <Link
                  data-testid={item.testId}
                  href={item.href}
                  aria-label={item.tooltip}
                  aria-current={item.active ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 ${
                    item.active
                      ? "text-[var(--color-brand-primary)]"
                      : "text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink"
                  }`}
                >
                  {item.icon}
                  <span className="sm:hidden text-[10px] font-medium tracking-[-0.015em] leading-none">
                    {item.label}
                  </span>
                </Link>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1 -z-10 rounded-full transition-opacity duration-150"
                />

                <TooltipPill label={item.tooltip} />
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Spacer (desktop lg+ only, keeps floating pill centered) */}
        <div className="flex-1 max-lg:hidden" aria-hidden="true" />
      </header>
    </div>
  );
}
