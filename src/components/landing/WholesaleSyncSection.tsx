"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRightIcon,
  BadgeCheckIcon,
  CheckIcon,
  StoreIcon,
} from "@/src/components/icons";

type AudienceRole = "retailer" | "wholesaler";

interface MarkupOption {
  id: "flat-5000" | "flat-7500" | "pct-25";
  label: string;
  markupDisplay: string;
  retailPrice: string;
}

const MARKUP_OPTIONS: readonly MarkupOption[] = [
  {
    id: "flat-5000",
    label: "+₦5,000",
    markupDisplay: "+₦5,000",
    retailPrice: "₦23,500",
  },
  {
    id: "flat-7500",
    label: "+₦7,500",
    markupDisplay: "+₦7,500",
    retailPrice: "₦26,000",
  },
  {
    id: "pct-25",
    label: "+25%",
    markupDisplay: "+25%",
    retailPrice: "₦23,125",
  },
];

const ROLE_CONTENT = {
  retailer: {
    ctaLabel: "Browse wholesale catalogs",
    ctaHref: "/dashboard/wholesale",
    steps: [
      {
        num: "01",
        title: "Import in one tap",
        body: "Pick a verified wholesaler and pull ready-to-sell products straight into your storefront.",
      },
      {
        num: "02",
        title: "Add your profit margin",
        body: "Set a flat fee or percentage once. Buyers only ever see your store name and retail price.",
      },
      {
        num: "03",
        title: "Sell without stockouts",
        body: "Stock and prices update automatically whenever your wholesaler sells out or restocks.",
      },
    ],
  },
  wholesaler: {
    ctaLabel: "List as a wholesaler",
    ctaHref: "/signup",
    steps: [
      {
        num: "01",
        title: "Publish your catalog once",
        body: "Upload products, wholesale pricing, and live stock counts in one central catalog.",
      },
      {
        num: "02",
        title: "Let retailers sell for you",
        body: "Verified retailers import your in-stock items and sell them under their own storefronts.",
      },
      {
        num: "03",
        title: "Sync every store instantly",
        body: "Update a size or price once and every connected retailer storefront updates automatically.",
      },
    ],
  },
} as const;

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export default function WholesaleSyncSection() {
  const prefersReducedMotion = useReducedMotion();
  const [role, setRole] = useState<AudienceRole>("retailer");
  const [markupId, setMarkupId] = useState<MarkupOption["id"]>("flat-7500");
  const [sizeLSoldOut, setSizeLSoldOut] = useState(false);
  const [syncedDemo, setSyncedDemo] = useState(false);

  const activeContent = ROLE_CONTENT[role];
  const activeMarkup =
    MARKUP_OPTIONS.find((m) => m.id === markupId) ?? MARKUP_OPTIONS[1];

  const handleRoleChange = (nextRole: AudienceRole) => {
    setRole(nextRole);
    setSyncedDemo(false);
  };

  return (
    <section
      id="wholesale-sync"
      aria-labelledby="wholesale-sync-heading"
      className="!mt-0 scroll-mt-8 relative overflow-x-clip lg:-ml-24 lg:pl-24 py-14 sm:py-20 md:py-[96px]"
      style={{ backgroundColor: "var(--color-canvas-mist)" }}
    >
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        {/* Header + Role Switcher */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-9 sm:mb-12 text-center md:text-left">
          <div>
            <h2
              id="wholesale-sync-heading"
              className="type-display max-w-[760px] mx-auto md:mx-0 uppercase text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-[var(--color-hero-dark-orange)] text-balance"
            >
              Publish once.{" "}
              <span className="block text-[var(--color-brand-primary)]">
                Sync every retailer.
              </span>
              <span className="block">Sell faster.</span>
            </h2>
            <p className="mt-4 type-body-lg text-[var(--color-slate-ink)] max-w-[540px] mx-auto md:mx-0">
              Wholesalers publish live inventory once. Retailers import in one
              tap with automated pricing and real-time stock sync.
            </p>
          </div>

          <div
            role="group"
            aria-label="Choose wholesale workflow view"
            className="pill-control p-1 inline-grid grid-cols-2 w-full max-w-[320px] sm:w-auto sm:inline-flex items-center gap-1 shrink-0 self-center md:self-end"
          >
            {(
              [
                { id: "retailer", label: "For Retailers" },
                { id: "wholesaler", label: "For Wholesalers" },
              ] as const
            ).map((tab) => {
              const isSelected = role === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleRoleChange(tab.id)}
                  className={`min-h-[44px] sm:min-h-[40px] px-4 sm:px-5 rounded-full text-[13px] font-medium tracking-[-0.014em] whitespace-nowrap active:scale-[0.96] transition-[background-color,color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-1 cursor-pointer ${
                    isSelected
                      ? "bg-[var(--color-hero-dark-orange)] text-white"
                      : "text-[var(--color-muted-gray)] hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main 12-Column Split: Editorial Steps + Clean Interactive Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: Clean 3-Step List + Single Contextual CTA */}
          <div className="lg:col-span-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={role}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <ol className="divide-y divide-black/[0.08] border-y border-black/[0.08]">
                  {activeContent.steps.map((step) => (
                    <li key={step.num} className="py-5 sm:py-6 flex gap-4">
                      <span className="text-[12px] font-semibold tracking-[0.04em] text-[var(--color-brand-primary)] tabular-nums pt-0.5 shrink-0">
                        {step.num}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[17px] sm:text-[18px] font-semibold tracking-[-0.025em] leading-[1.25] text-ink">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-[14px] leading-[1.55] tracking-[-0.014em] text-[var(--color-slate-ink)] text-pretty">
                          {step.body}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="mt-6 sm:mt-7 justify-center md:justify-start flex">
                  <Link
                    href={activeContent.ctaHref}
                    className="btn-brand-pill min-h-[46px] ps-6 pe-5 text-[14px] font-medium hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[transform,background-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2"
                  >
                    <span>{activeContent.ctaLabel}</span>
                    <ArrowUpRightIcon aria-hidden="true" className="w-4 h-4" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right: Single Elevated Preview Card */}
          <div className="lg:col-span-7">
            <div className="card-elevated rounded-[20px] md:rounded-[28px] bg-white p-5 sm:p-7 shadow-[var(--shadow-card)]">
              {/* Card Top: Supplier + Live Status */}
              <div className="flex items-center justify-between gap-3 pb-4 sm:pb-5 border-b border-[var(--color-faint-border)]">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-hero-dark-orange)] text-white">
                    <StoreIcon aria-hidden="true" className="w-[18px] h-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-ink">
                        Balogun Luxe Wholesale
                      </p>
                      <BadgeCheckIcon
                        aria-hidden="true"
                        className="w-4 h-4 shrink-0 text-[var(--color-brand-primary)]"
                      />
                    </div>
                    <p className="text-[12.5px] text-[var(--color-muted-gray)] tabular-nums">
                      {role === "retailer"
                        ? "48 items ready to import"
                        : "214 connected storefronts"}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--color-muted-gray)] shrink-0">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#16794f]"
                  />
                  <span>Live sync</span>
                </span>
              </div>

              {/* Product Row */}
              <div className="py-5 sm:py-6 border-b border-[var(--color-faint-border)] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-[14px] bg-[var(--color-canvas-mist)] outline outline-1 -outline-offset-1 outline-black/10">
                    <Image
                      src="/image1.jpg"
                      alt="Adire Silk Two-Piece"
                      fill
                      sizes="64px"
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] sm:text-[16px] font-semibold tracking-[-0.02em] text-ink">
                      Adire Silk Two-Piece
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-[var(--color-muted-gray)] tabular-nums">
                      {role === "wholesaler" && sizeLSoldOut
                        ? "8 in stock · Size L hidden across stores"
                        : "12 in stock · Sizes S–XL"}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[11px] font-medium text-[var(--color-muted-gray)]">
                    {role === "retailer" ? "Your store price" : "Synced stores"}
                  </p>
                  <p className="mt-0.5 text-[18px] sm:text-[20px] font-semibold tracking-[-0.03em] text-ink tabular-nums">
                    {role === "retailer" ? activeMarkup.retailPrice : "214"}
                  </p>
                </div>
              </div>

              {/* Single Interactive Control + Clean 3-Column Metrics */}
              <div className="py-5 sm:py-6 space-y-5">
                {role === "retailer" ? (
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-[12.5px] font-medium text-[var(--color-slate-ink)]">
                      Markup rule
                    </span>
                    <div
                      role="group"
                      aria-label="Preview markup rule"
                      className="inline-flex items-center gap-1.5"
                    >
                      {MARKUP_OPTIONS.map((option) => {
                        const active = option.id === markupId;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setMarkupId(option.id);
                              setSyncedDemo(false);
                            }}
                            className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-[12px] font-medium tabular-nums active:scale-[0.96] transition-[background-color,color,transform] duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] ${
                              active
                                ? "bg-[var(--color-hero-dark-orange)] text-white"
                                : "bg-[var(--color-canvas-mist)] text-[var(--color-slate-ink)] hover:bg-[var(--color-faint-border)]"
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-[12.5px] font-medium text-[var(--color-slate-ink)]">
                      Inventory update
                    </span>
                    <button
                      type="button"
                      aria-pressed={sizeLSoldOut}
                      onClick={() => {
                        setSizeLSoldOut((prev) => !prev);
                        setSyncedDemo(false);
                      }}
                      className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-[12px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] ${
                        sizeLSoldOut
                          ? "bg-[var(--color-hero-dark-orange)] text-white"
                          : "bg-[var(--color-canvas-mist)] text-[var(--color-slate-ink)] hover:bg-[var(--color-faint-border)]"
                      }`}
                    >
                      {sizeLSoldOut
                        ? "Restore Size L stock"
                        : "Mark Size L sold out"}
                    </button>
                  </div>
                )}

                <dl className="grid grid-cols-3 gap-3 pt-1">
                  <div>
                    <dt className="text-[11.5px] text-[var(--color-muted-gray)]">
                      Wholesale
                    </dt>
                    <dd className="mt-0.5 text-[14px] font-semibold text-ink tabular-nums">
                      ₦18,500
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[var(--color-muted-gray)]">
                      {role === "retailer" ? "Your markup" : "Stock left"}
                    </dt>
                    <dd className="mt-0.5 text-[14px] font-semibold text-[var(--color-brand-primary)] tabular-nums">
                      {role === "retailer"
                        ? activeMarkup.markupDisplay
                        : sizeLSoldOut
                          ? "8 units"
                          : "12 units"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[var(--color-muted-gray)]">
                      {role === "retailer" ? "Storefront" : "Sync speed"}
                    </dt>
                    <dd className="mt-0.5 text-[14px] font-semibold text-ink tabular-nums">
                      {role === "retailer" ? "Your brand" : "0.4s"}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Single Primary Action */}
              <button
                type="button"
                onClick={() => setSyncedDemo((prev) => !prev)}
                className={`w-full min-h-[46px] rounded-full px-5 text-[13.5px] font-medium tracking-[-0.014em] inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2 ${
                  syncedDemo
                    ? "bg-[var(--color-hero-dark-orange)] text-white"
                    : "btn-brand-pill hover:bg-[var(--color-brand-hover)]"
                }`}
              >
                {syncedDemo ? (
                  <>
                    <CheckIcon aria-hidden="true" className="w-4 h-4" />
                    <span>
                      {role === "retailer"
                        ? "Imported 48 items to sellexplore.shop/zainab"
                        : "Synced across 214 retailer storefronts"}
                    </span>
                  </>
                ) : (
                  <span>
                    {role === "retailer"
                      ? "Import 48 items to your store"
                      : "Sync update to 214 storefronts"}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
