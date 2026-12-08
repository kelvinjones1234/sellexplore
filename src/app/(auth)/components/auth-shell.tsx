"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeftIcon,
  CheckIcon,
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

type EditorialSpec = {
  eyebrow: string;
  mobileLine1: string;
  mobileEmphasis: string;
  desktopLead: string;
  desktopEmphasis: string;
  desktopAccent: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  badgeTag: string;
  badgeLabel: string;
  cardCaption: string;
};

const EDITORIAL_COPY: Record<AuthVariant, EditorialSpec> = {
  signin: {
    eyebrow: "Merchant Studio",
    mobileLine1: "Check stock,",
    mobileEmphasis: "ship & get paid.",
    desktopLead: "Check stock,",
    desktopEmphasis: "ship orders,",
    desktopAccent: "watch payouts land.",
    subtitle:
      "Manage products, instant checkout links, and deliveries from one calm workspace.",
    imageSrc: "/image1.jpg",
    imageAlt:
      "Nigerian merchant managing her SellExplore storefront on her phone",
    badgeTag: "Storefront & Orders",
    badgeLabel: "sellexplore.com/eko-atelier",
    cardCaption: "Paystack T+1 payouts · 1-tap WhatsApp checkout",
  },
  signup: {
    eyebrow: "Start selling free",
    mobileLine1: "Open a store",
    mobileEmphasis: "buyers trust.",
    desktopLead: "Stop sending",
    desktopEmphasis: "prices one by one.",
    desktopAccent: "Open a store buyers trust.",
    subtitle:
      "Turn your catalog or a wholesaler’s live stock into a fast storefront found on Google.",
    imageSrc: "/image3.jpg",
    imageAlt: "Merchant syncing live customer orders and stock on SellExplore",
    badgeTag: "Storefront & Ads",
    badgeLabel: "sellexplore.com/your-brand",
    cardCaption: "Live in 5 minutes · Free to launch",
  },
  "recovery-request": {
    eyebrow: "Account recovery",
    mobileLine1: "Back to your",
    mobileEmphasis: "studio fast.",
    desktopLead: "Back to your",
    desktopEmphasis: "merchant studio",
    desktopAccent: "in moments.",
    subtitle:
      "Request a secure, single-use reset link and return to managing your orders right away.",
    imageSrc: "/image4.jpg",
    imageAlt: "SellExplore merchant managing store deliveries",
    badgeTag: "Protected Access",
    badgeLabel: "Single-use reset link",
    cardCaption: "Valid for 1 hour · Encrypted delivery",
  },
  "recovery-reset": {
    eyebrow: "Security check",
    mobileLine1: "Set a fresh",
    mobileEmphasis: "passkey.",
    desktopLead: "Set a fresh",
    desktopEmphasis: "seller passkey",
    desktopAccent: "and keep selling.",
    subtitle:
      "Choose a strong password for your seller account and pick up right where you left off.",
    imageSrc: "/image6.jpg",
    imageAlt: "SellExplore storefront product display",
    badgeTag: "Protected Access",
    badgeLabel: "Encrypted update",
    cardCaption: "Instant studio access · Zero downtime",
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
    <div className="flex-1 flex flex-col">
      {/* Compact Mobile & Tablet Hero Band (mirrors landing HeroSection on < lg) */}
      <div className="lg:hidden bg-[var(--color-hero-dark-orange)] text-white px-4 pt-2 pb-10 text-center">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E5CFC6] mb-1.5">
          <span>{copy.eyebrow}</span>
        </p>
        <h2 className="type-display !text-[clamp(1.625rem,5.5vw,2.25rem)] !leading-[1.06] font-semibold tracking-[-0.035em] text-white">
          <span>{copy.mobileLine1} </span>
          <span className="italic font-normal text-[#E5CFC6]">
            {copy.mobileEmphasis}
          </span>
        </h2>
      </div>

      {/* Main Split Workspace */}
      <div className="w-full max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8 -mt-5 lg:mt-0 lg:py-10 pb-24 sm:pb-28 lg:pb-10 flex-1 flex items-start lg:items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-center">
          {/* Left Editorial Showcase Panel (Desktop lg+) — echoes landing Hero + SellerPainPoint */}
          <motion.aside
            {...fadeProps(0)}
            aria-label="SellExplore merchant showcase"
            className="hidden lg:flex lg:col-span-6 flex-col justify-between rounded-[28px] bg-[var(--color-hero-dark-orange)] text-white p-8 xl:p-10 shadow-[var(--shadow-card)] overflow-hidden"
          >
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E5CFC6]">
                <span>{copy.eyebrow}</span>
              </p>

              <h2 className="mt-4 font-semibold text-[clamp(2rem,1.45rem+1.65vw,2.75rem)] leading-[1.05] tracking-[-0.04em] text-white text-balance">
                {copy.desktopLead}{" "}
                <span className="italic font-normal text-[#E5CFC6]">
                  {copy.desktopEmphasis}
                </span>
                <span className="block text-[var(--color-brand-primary)]">
                  {copy.desktopAccent}
                </span>
              </h2>

              <p className="mt-3.5 max-w-[430px] text-[15px] font-normal tracking-[-0.015em] leading-[1.5] text-[#E5CFC6] text-pretty">
                {copy.subtitle}
              </p>
            </div>

            {/* Framed Editorial Photography Card (matches SellerPainPoint Card 01) */}
            <div className="mt-7">
              <div className="relative rounded-[20px] overflow-hidden min-h-[246px] ring-1 ring-inset ring-black/10 bg-[var(--color-espresso-scrim)] flex flex-col justify-end">
                <Image
                  src={copy.imageSrc}
                  alt={copy.imageAlt}
                  fill
                  sizes="(min-width: 1024px) 520px, 100vw"
                  priority
                  className="object-cover object-[50%_20%]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ background: "var(--scale-scrim-warm)" }}
                />

                {/* Frosted Storefront Pill */}
                <div className="relative z-10 mx-4 mb-3 flex items-center gap-3 rounded-[14px] bg-white/95 px-3.5 py-2.5 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.18)] text-[var(--color-hero-dark-orange)]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary)] text-white">
                    {isAuthToggle ? (
                      <StoreIcon aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <ShieldCheckIcon aria-hidden="true" className="h-4 w-4" />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--color-terracotta-muted)]">
                      {copy.badgeTag}
                    </span>
                    <span className="truncate text-[13.5px] font-semibold tracking-[-0.02em] leading-snug text-[var(--color-hero-dark-orange)]">
                      {copy.badgeLabel}
                    </span>
                  </span>
                  <CheckIcon
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[var(--color-brand-primary)]"
                    strokeWidth={2}
                  />
                </div>

                <div className="relative z-10 px-4 pb-3.5 flex items-center justify-between gap-2 text-[12px] font-medium tracking-[-0.01em] text-[#E5CFC6]">
                  <span>{copy.cardCaption}</span>
                </div>
              </div>
            </div>
          </motion.aside>

          {/* Right Precision Auth Card */}
          <motion.div
            {...fadeProps(0.06)}
            className="lg:col-span-6 w-full flex flex-col items-center lg:items-end"
          >
            <div className="w-full max-w-[440px]">
              <div className="rounded-[20px] sm:rounded-[28px] bg-white p-5 sm:p-8">
                {isAuthToggle && (
                  <div
                    role="navigation"
                    aria-label="Switch authentication mode"
                    className="pill-control p-1 grid grid-cols-2 gap-1 mb-6"
                  >
                    <Link
                      href="/signin"
                      aria-current={variant === "signin" ? "page" : undefined}
                      className={`min-h-[40px] rounded-full text-[13px] tracking-[-0.015em] flex items-center justify-center active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                        variant === "signin"
                          ? "bg-[var(--color-hero-dark-orange)] text-white font-medium"
                          : "text-[var(--color-muted-gray)] hover:text-[var(--color-hero-dark-orange)] font-medium"
                      }`}
                    >
                      Sign in
                    </Link>
                    <Link
                      href="/signup"
                      aria-current={variant === "signup" ? "page" : undefined}
                      className={`min-h-[40px] rounded-full text-[13px] tracking-[-0.015em] flex items-center justify-center active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                        variant === "signup"
                          ? "bg-[var(--color-hero-dark-orange)] text-white font-medium"
                          : "text-[var(--color-muted-gray)] hover:text-[var(--color-hero-dark-orange)] font-medium"
                      }`}
                    >
                      Create account
                    </Link>
                  </div>
                )}

                {isRecovery && (
                  <Link
                    href="/signin"
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium tracking-[-0.01em] text-[var(--color-slate-ink)]/75 hover:text-[var(--color-hero-dark-orange)] mb-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded-full py-1 pr-2"
                  >
                    <ArrowLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Back to sign in</span>
                  </Link>
                )}

                {children}
              </div>

              <div className="mt-4 flex items-center justify-center">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[-0.01em] text-[var(--color-slate-ink)]/75">
                  <ShieldCheckIcon
                    className="w-3.5 h-3.5 shrink-0 text-[var(--color-brand-primary)]"
                    strokeWidth={1.6}
                  />
                  <span>Protected merchant access · SellExplore</span>
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
