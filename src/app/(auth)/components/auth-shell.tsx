"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeftIcon,
  ShieldCheckIcon,
  StoreIcon,
} from "@/src/components/icons";

export type AuthVariant =
  | "signin"
  | "signup"
  | "recovery-request"
  | "recovery-reset";

interface AuthShellProps {
  variant: AuthVariant;
  children: React.ReactNode;
}

const EDITORIAL_COPY: Record<
  AuthVariant,
  {
    eyebrow: string;
    headlineLead: string;
    headlineAccent: string;
    subtitle: string;
    urlPath: string;
    urlMeta: string;
  }
> = {
  signin: {
    eyebrow: "Merchant Studio",
    headlineLead: "Your storefront,",
    headlineAccent: "always open",
    subtitle:
      "Manage products, instant checkout links, and deliveries from one calm workspace.",
    urlPath: "sellexplore.com/eko-atelier",
    urlMeta: "Live checkout",
  },
  signup: {
    eyebrow: "Start selling",
    headlineLead: "Open your store",
    headlineAccent: "in minutes",
    subtitle:
      "Turn chat orders into a curated storefront with instant payouts and built-in delivery.",
    urlPath: "sellexplore.com/your-store",
    urlMeta: "Free to launch",
  },
  "recovery-request": {
    eyebrow: "Account recovery",
    headlineLead: "Back to your",
    headlineAccent: "studio fast",
    subtitle:
      "Request a secure, single-use reset link and return to managing your orders in moments.",
    urlPath: "Single-use reset link",
    urlMeta: "1 hr validity",
  },
  "recovery-reset": {
    eyebrow: "Security check",
    headlineLead: "Set a fresh",
    headlineAccent: "passkey",
    subtitle:
      "Choose a strong password for your seller account and pick up right where you left off.",
    urlPath: "Single-use reset link",
    urlMeta: "Encrypted update",
  },
};

export default function AuthShell({ variant, children }: AuthShellProps) {
  const prefersReducedMotion = useReducedMotion();
  const copy = EDITORIAL_COPY[variant];

  const isAuthToggle = variant === "signin" || variant === "signup";
  const isRecovery =
    variant === "recovery-request" || variant === "recovery-reset";

  const fadeProps = (delay: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.36,
            delay,
            ease: [0.23, 1, 0.32, 1] as const,
          },
        };

  return (
    <div className="w-full max-w-[1140px] mx-auto px-3 sm:px-6 lg:px-10 pt-3 sm:pt-6 lg:py-10 pb-24 sm:pb-28 lg:pb-10 flex-1 flex items-center">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Editorial Vitrine (Desktop lg+) */}
        <motion.aside
          {...fadeProps(0)}
          aria-label="SellExplore merchant showcase"
          className="hidden lg:flex lg:col-span-6 flex-col justify-center pr-2"
        >
          <p className="text-[clamp(2.1rem,1.6rem+1.6vw,2.85rem)] font-semibold tracking-[-0.045em] leading-[1.06] text-black text-balance">
            {copy.headlineLead}{" "}
            <span className="block">
              {copy.headlineAccent}
            </span>
          </p>

          <p className="mt-3.5 max-w-[420px] text-[15px] font-normal tracking-[-0.015em] leading-[1.5] text-[#6e6a68] text-pretty">
            {copy.subtitle}
          </p>

          {/* Sculptural Floating Product Vitrine */}
          {isAuthToggle ? (
            <div className="mt-9 relative max-w-[460px]">
              <div className="flex items-end">
                {/* Primary Card */}
                <div className="w-[235px] shrink-0 rounded-[28px] bg-white shadow-[var(--shadow-card)] p-2 pb-3 -rotate-[1.25deg]">
                  <div className="relative aspect-[4/4.3] w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                    <Image
                      src={variant === "signin" ? "/image1.jpg" : "/image3.jpg"}
                      alt={
                        variant === "signin"
                          ? "Curated fashion product showcase"
                          : "Independent storefront showcase"
                      }
                      fill
                      sizes="235px"
                      priority
                      className="object-cover"
                    />
                  </div>
                  <div className="px-1.5 pt-2.5 flex items-baseline justify-between gap-2">
                    <p className="text-[13px] font-semibold tracking-[-0.015em] text-black truncate">
                      {variant === "signin" ? "Eko Atelier" : "Lumina Studio"}
                    </p>
                    <span className="text-[11px] font-medium text-[#787574] tabular-nums shrink-0">
                      {variant === "signin" ? "₦42,000" : "2 min setup"}
                    </span>
                  </div>
                </div>

                {/* Secondary Overlapping Card */}
                <div className="w-[195px] shrink-0 rounded-[28px] bg-white shadow-[var(--shadow-card)] p-2 pb-3 -ml-6 translate-y-7 rotate-[2deg]">
                  <div className="relative aspect-square w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                    <Image
                      src={variant === "signin" ? "/image4.jpg" : "/image6.jpg"}
                      alt="Merchant lifestyle product photography"
                      fill
                      sizes="195px"
                      priority
                      className="object-cover"
                    />
                  </div>
                  <div className="px-1.5 pt-2.5">
                    <p className="text-[13px] font-semibold tracking-[-0.015em] text-black truncate">
                      {variant === "signin" ? "Savanna Objects" : "Pulse Craft"}
                    </p>
                    <p className="text-[11px] text-[#787574] tracking-[-0.01em] tabular-nums">
                      {variant === "signin"
                        ? "14 orders today"
                        : "Built-in delivery"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Anchored Storefront Pill */}
              <div className="mt-11 inline-flex items-center gap-2.5 rounded-full bg-white shadow-[var(--shadow-pill)] border border-[#ebebeb] px-3.5 py-2">
                <span className="w-[22px] h-[22px] rounded-full bg-[var(--color-brand-primary)] flex items-center justify-center text-white shrink-0">
                  <StoreIcon className="w-3 h-3" strokeWidth={1.75} />
                </span>
                <span className="text-[12px] font-medium tracking-[-0.015em] text-black">
                  {copy.urlPath}
                </span>
                <span aria-hidden="true" className="w-px h-3 bg-[#ebebeb]" />
                <span className="text-[11px] font-medium tracking-[-0.01em] text-[#6e6a68]">
                  {copy.urlMeta}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-9 relative max-w-[460px]">
              <div className="flex items-end gap-4">
                <div className="w-[260px] shrink-0 rounded-[28px] bg-white shadow-[var(--shadow-card)] p-2 pb-3 -rotate-[1deg]">
                  <div className="relative aspect-[4/3.6] w-full rounded-[20px] overflow-hidden bg-[#f2f4f5] ring-1 ring-inset ring-black/10">
                    <Image
                      src={
                        variant === "recovery-request"
                          ? "/image4.jpg"
                          : "/image1.jpg"
                      }
                      alt="SellExplore merchant collection"
                      fill
                      sizes="260px"
                      priority
                      className="object-cover"
                    />
                  </div>
                  <div className="px-1.5 pt-2.5 flex items-baseline justify-between gap-2">
                    <p className="text-[13px] font-semibold tracking-[-0.015em] text-black truncate">
                      Verified Merchant Access
                    </p>
                    <span className="text-[11px] font-medium text-[#787574] shrink-0">
                      Protected
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-7 inline-flex items-center gap-2.5 rounded-full bg-white shadow-[var(--shadow-pill)] border border-[#ebebeb] px-3.5 py-2">
                <span className="w-[22px] h-[22px] rounded-full bg-[var(--color-brand-primary)] flex items-center justify-center text-white shrink-0">
                  <ShieldCheckIcon className="w-3 h-3" strokeWidth={1.75} />
                </span>
                <span className="text-[12px] font-medium tracking-[-0.015em] text-black">
                  {copy.urlPath}
                </span>
                <span aria-hidden="true" className="w-px h-3 bg-[#ebebeb]" />
                <span className="text-[11px] font-medium tracking-[-0.01em] text-[#6e6a68] tabular-nums">
                  {copy.urlMeta}
                </span>
              </div>
            </div>
          )}
        </motion.aside>

        {/* Right Precision Auth Card */}
        <motion.div
          {...fadeProps(0.07)}
          className="lg:col-span-6 w-full flex flex-col items-center lg:items-end"
        >
          <div className="w-full max-w-[440px]">
            <div className="rounded-[22px] sm:rounded-[28px] bg-white shadow-[var(--shadow-card)] p-5 sm:p-8">
              {isAuthToggle && (
                <div
                  role="navigation"
                  aria-label="Switch authentication mode"
                  className="rounded-full bg-[#f2f4f5] p-1 grid grid-cols-2 mb-6"
                >
                  <Link
                    href="/signin"
                    aria-current={variant === "signin" ? "page" : undefined}
                    className={`min-h-[40px] rounded-full text-[13px] tracking-[-0.015em] flex items-center justify-center transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                      variant === "signin"
                        ? "bg-white text-black shadow-[var(--shadow-pill)] font-medium"
                        : "text-[#6e6a68] hover:text-black font-normal"
                    }`}
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    aria-current={variant === "signup" ? "page" : undefined}
                    className={`min-h-[40px] rounded-full text-[13px] tracking-[-0.015em] flex items-center justify-center transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                      variant === "signup"
                        ? "bg-white text-black shadow-[var(--shadow-pill)] font-medium"
                        : "text-[#6e6a68] hover:text-black font-normal"
                    }`}
                  >
                    Create account
                  </Link>
                </div>
              )}

              {isRecovery && (
                <Link
                  href="/signin"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium tracking-[-0.01em] text-[#6e6a68] hover:text-black mb-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded-full py-1 pr-2"
                >
                  <ArrowLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Back to sign in</span>
                </Link>
              )}

              {children}
            </div>

            <div className="mt-4 flex items-center justify-center">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[-0.01em] text-[#787574]">
                <ShieldCheckIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.6}
                />
                <span>Protected merchant access · SellExplore</span>
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
