"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { RiffLogo } from "@/src/components/riff-logo";
import {
  ExploreGridIcon,
  HomeIcon,
  PackageIcon,
  ShoppingCartIcon,
  TagIcon,
  UserIcon,
} from "@/src/components/icons";

const ACCOUNT_AVATAR_BG =
  "rgba(255, 245, 240, 0.38) 0%, rgba(255, 245, 240, 0.25) 28%, rgba(255, 245, 240, 0.08) 55%, rgba(255, 245, 240, 0) 100%), linear-gradient(rgba(188, 86, 51, 0.9), rgba(188, 86, 51, 0.9))";

function TooltipPill({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none hidden lg:inline-flex items-center whitespace-nowrap absolute left-[64px] top-1/2 -translate-y-1/2 rounded-full bg-black text-white px-2.5 py-1 text-[11px] font-medium tracking-[-0.017em] opacity-0 translate-x-[-4px] transition-[opacity,transform] duration-150 ease-out group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0"
    >
      {label}
    </span>
  );
}

function AvatarBadge({
  initial,
  sizeClass,
}: {
  initial: string | null;
  sizeClass: string;
}) {
  return (
    <div
      data-testid="avatar"
      className={`relative flex items-center justify-center overflow-hidden text-white rounded-full after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border-[0.5px] after:border-solid after:border-black/10 ${sizeClass}`}
      style={{
        backgroundColor: "var(--color-brand-primary)",
        backgroundImage: ACCOUNT_AVATAR_BG,
      }}
    >
      {initial ? (
        <span className="relative text-center text-[14px] lg:text-[18px] font-semibold tracking-[-0.02em] leading-none">
          {initial}
        </span>
      ) : (
        <UserIcon
          aria-hidden="true"
          className="relative w-4 h-4 lg:w-5 lg:h-5 text-white"
        />
      )}
    </div>
  );
}

const navItemWrapperClass =
  "group relative isolate flex h-[56px] shrink-0 items-center justify-center max-sm:flex-1 sm:w-[56px] [&>:is(a,button)]:size-full [&>:is(a,button)]:rounded-full [&>:is(a,button)]:p-0 [&>:is(a,button)]:transition-colors [&>:is(a,button)]:active:scale-[0.96] [&>:is(a,button):focus-visible]:outline-2 [&>:is(a,button):focus-visible]:-outline-offset-4 [&>:is(a,button):focus-visible]:outline-[var(--color-brand-primary)]";

export default function FloatingNavHeader() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const logoLinkRef = useRef<HTMLAnchorElement>(null);

  const userInitial = session?.user?.name
    ? session.user.name.trim().charAt(0).toUpperCase()
    : session?.user?.email
    ? session.user.email.trim().charAt(0).toUpperCase()
    : null;

  const accountHref = session?.user ? "/dashboard" : "/signin";
  const accountLabel = session?.user ? "Seller Dashboard" : "Sign in";

  const isHome = pathname === "/";
  const [useWhiteLogo, setUseWhiteLogo] = useState(isHome);

  useEffect(() => {
    let rafId = 0;

    const updateLogoContrast = () => {
      rafId = 0;
      const linkEl = logoLinkRef.current;
      if (!linkEl) return;

      const rect = linkEl.getBoundingClientRect();
      if (rect.height === 0) {
        setUseWhiteLogo(pathname === "/");
        return;
      }

      const midY = rect.top + rect.height / 2;
      const darkBands = document.querySelectorAll<HTMLElement>(
        ".landing-hero-band, footer",
      );

      let overDarkBand = false;
      for (const band of darkBands) {
        const bandRect = band.getBoundingClientRect();
        if (bandRect.top <= midY && bandRect.bottom >= midY) {
          overDarkBand = true;
          break;
        }
      }

      setUseWhiteLogo(overDarkBand);
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateLogoContrast);
    };

    updateLogoContrast();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [pathname]);
  const isExplore =
    pathname === "/explore" ||
    (pathname.startsWith("/explore/") && !pathname.startsWith("/explore/stores"));
  const isStores = pathname.startsWith("/explore/stores");
  const isDashboard = pathname.startsWith("/dashboard");

  return (
    <div className="lg:sticky lg:top-0 lg:z-50 lg:h-screen lg:w-0 lg:overflow-visible lg:shrink-0">
      <header
        data-testid="HeaderWrapper"
        className="pointer-events-none fixed bottom-0 z-50 flex items-center justify-center max-lg:inset-x-0 max-sm:rounded-t-[28px] max-sm:bg-white max-sm:pb-[env(safe-area-inset-bottom)] max-sm:border-t max-sm:border-black/[0.08] sm:bottom-[max(16px,env(safe-area-inset-bottom))] lg:static lg:h-full lg:w-[96px] lg:flex-col lg:items-start lg:justify-start lg:gap-4 lg:overflow-visible lg:p-5"
      >
        {/* Top Brand Mark (desktop lg+ only) */}
        <div className="flex flex-1 max-lg:hidden">
          <Link
            ref={logoLinkRef}
            href="/"
            aria-label="Riff Home"
            data-testid="ShopLogoLink"
            className="group pointer-events-auto flex size-14 items-center justify-center rounded-[20px] active:scale-[0.96] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            <span className="relative grid place-items-center [&>*]:[grid-area:1/1]">
              <RiffLogo
                variant="orange"
                decorative
                className={`w-11 h-auto transition-[opacity,transform] duration-150 group-hover:scale-105 ${
                  useWhiteLogo ? "opacity-0" : "opacity-100"
                }`}
                priority
              />
              <RiffLogo
                variant="white"
                decorative
                className={`w-11 h-auto transition-[opacity,transform] duration-150 group-hover:scale-105 ${
                  useWhiteLogo ? "opacity-100" : "opacity-0"
                }`}
                priority
              />
            </span>
          </Link>
        </div>

        {/* Middle Main Floating Pill / Bottom Dock */}
        <div className="flex flex-1 items-center sm:justify-center">
          <nav
            aria-label="Main"
            className="pointer-events-auto flex shrink-0 items-center rounded-full max-sm:flex-1 sm:bg-white/80 sm:border sm:border-black/[0.08] sm:backdrop-blur-md lg:flex-col"
          >
            {/* 1. Home */}
            <div className={navItemWrapperClass}>
              <Link
                data-testid="HeaderLink-Home"
                href="/"
                aria-label="Home"
                aria-current={isHome ? "page" : undefined}
                className={`relative flex items-center justify-center transition-[transform,color] ${
                  isHome
                    ? "text-[var(--color-brand-primary)]"
                    : "text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink"
                }`}
              >
                <HomeIcon
                  data-testid="icon-home-filled"
                  className="size-6 text-inherit"
                  aria-hidden="true"
                />
              </Link>
              <div
                aria-hidden="true"
                data-testid="navigation-hover-indicator"
                className={`pointer-events-none absolute inset-1 -z-10 rounded-full bg-black/[0.05] transition-opacity duration-150 ${
                  isHome ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                }`}
              />
              <TooltipPill label="Home" />
            </div>

            {/* 2. Explore */}
            <div className={navItemWrapperClass}>
              <Link
                data-testid="HeaderLink-Explore"
                href="/explore"
                aria-label="Explore"
                aria-current={isExplore ? "page" : undefined}
                className={`relative flex items-center justify-center transition-[transform,color] ${
                  isExplore
                    ? "text-[var(--color-brand-primary)]"
                    : "text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink"
                }`}
              >
                <ExploreGridIcon
                  aria-hidden="true"
                  data-testid="icon-grid-filled"
                  className="size-6 text-inherit"
                />
              </Link>
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-1 -z-10 rounded-full bg-black/[0.05] transition-opacity duration-150 ${
                  isExplore ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                }`}
              />
              <TooltipPill label="Explore" />
            </div>

            {/* 3. Stores */}
            <div className={navItemWrapperClass}>
              <Link
                data-testid="HeaderLink-Stores"
                href="/explore/stores"
                aria-label="Browse stores"
                aria-current={isStores ? "page" : undefined}
                className={`relative flex items-center justify-center transition-[transform,color] ${
                  isStores
                    ? "text-[var(--color-brand-primary)]"
                    : "text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink"
                }`}
              >
                <ShoppingCartIcon
                  data-testid="icon-cart-filled"
                  className="size-6 text-inherit"
                  aria-hidden="true"
                />
              </Link>
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-1 -z-10 rounded-full bg-black/[0.05] transition-opacity duration-150 ${
                  isStores ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                }`}
              />
              <TooltipPill label="Stores" />
            </div>

            {/* 4. Pricing (desktop lg+ only) */}
            <div className={`max-lg:hidden ${navItemWrapperClass}`}>
              <Link
                data-testid="HeaderLink-Pricing"
                href="/#pricing"
                aria-label="Pricing"
                className="relative flex items-center justify-center text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink transition-[transform,color]"
              >
                <TagIcon
                  data-testid="icon-tag-filled"
                  className="size-6 text-inherit"
                  aria-hidden="true"
                />
              </Link>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 -z-10 rounded-full bg-black/[0.05] opacity-0 group-hover:opacity-100 transition-opacity duration-150"
              />
              <TooltipPill label="Pricing" />
            </div>

            {/* 5. Dashboard / Orders */}
            <div className={navItemWrapperClass}>
              <Link
                data-testid="HeaderLink-Dashboard"
                href="/dashboard"
                aria-label="Dashboard"
                aria-current={isDashboard ? "page" : undefined}
                className={`relative flex items-center justify-center transition-[transform,color] ${
                  isDashboard
                    ? "text-[var(--color-brand-primary)]"
                    : "text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink"
                }`}
              >
                <PackageIcon
                  data-testid="icon-order-filled"
                  className="size-6 text-inherit"
                  aria-hidden="true"
                />
              </Link>
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-1 -z-10 rounded-full bg-black/[0.05] transition-opacity duration-150 ${
                  isDashboard
                    ? "opacity-100"
                    : "opacity-0 group-hover:opacity-100"
                }`}
              />
              <TooltipPill label="Dashboard" />
            </div>

            {/* 6. Account (mobile & tablet < lg) */}
            <div className={`lg:hidden ${navItemWrapperClass}`}>
              <Link
                href={accountHref}
                aria-label={accountLabel}
                className="relative flex items-center justify-center"
              >
                <AvatarBadge initial={userInitial} sizeClass="size-8" />
              </Link>
            </div>
          </nav>
        </div>

        {/* Bottom Account Pill (desktop lg+ only) */}
        <div className="flex flex-1 items-end max-lg:hidden">
          <nav
            aria-label="Account"
            className="pointer-events-auto flex shrink-0 items-center rounded-full bg-white/80 border border-black/[0.08] backdrop-blur-md lg:flex-col"
          >
            {/* Account Avatar */}
            <div className={navItemWrapperClass}>
              <Link
                href={accountHref}
                aria-label={accountLabel}
                className="relative flex items-center justify-center"
              >
                <AvatarBadge
                  initial={userInitial}
                  sizeClass="size-8 lg:size-12"
                />
              </Link>
              <TooltipPill label={accountLabel} />
            </div>
          </nav>
        </div>
      </header>
    </div>
  );
}
