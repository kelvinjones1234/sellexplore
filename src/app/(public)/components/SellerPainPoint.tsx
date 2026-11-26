"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  StarIcon,
  StoreIcon,
} from "@/src/components/icons";

const WEEKLY_BARS = [
  { height: "36%", peak: false },
  { height: "52%", peak: false },
  { height: "44%", peak: false },
  { height: "68%", peak: false },
  { height: "60%", peak: false },
  { height: "84%", peak: "soft" as const },
  { height: "100%", peak: "full" as const },
];

export default function SellerPainPoint() {
  const prefersReducedMotion = useReducedMotion();

  const motionProps = (delay: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: {
            duration: 0.38,
            delay,
            ease: [0.23, 1, 0.32, 1] as const,
          },
        };

  return (
    <section className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
      {/* Editorial Section Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-7 sm:mb-10">
        <div>
          <h2 className="text-[clamp(1.5rem,1.2rem+1.2vw,2.25rem)] font-bold tracking-[-0.04em] leading-[1.15] text-ink">
            Everything you need to{" "}
            <span className="block text-[var(--color-brand-primary)]">
              sell and scale
            </span>
          </h2>
        </div>

        <p className="max-w-[380px] text-[14px] font-normal tracking-[-0.015em] leading-[1.5] text-[var(--color-muted-gray)] text-pretty">
          Storefront, payments, orders, and discovery — in one workspace.
        </p>
      </div>

      {/* 12-Column Asymmetric Diagonal Mosaic on lg+, Balanced 2-Col on md */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Card 01 (7 cols on lg+) — Editorial Split Showcase */}
        <motion.article
          {...motionProps(0)}
          className="group md:col-span-2 lg:col-span-7 bg-[#FFF3EE] rounded-[20px] md:rounded-[28px] p-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
        >
          <div className="lg:col-span-6 p-3.5 sm:p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2.5 text-[11px] font-medium tracking-[-0.01em] text-[#332f2d] mb-3">
                <span className="tabular-nums text-ink font-semibold">01</span>
                <span aria-hidden="true" className="h-px flex-1 bg-[#ebebeb]" />
                <span>Storefront &amp; Ads</span>
              </div>

              <h3 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.03em] leading-[1.2] text-ink text-balance">
                Sell beyond your DMs
              </h3>
              <p className="mt-2.5 text-[13.5px] sm:text-[14px] leading-[1.5] tracking-[-0.015em] text-[#332f2d] text-pretty">
                Launch a storefront in minutes, link ads straight to checkout,
                and get featured on Explore.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-medium tracking-[-0.015em] text-[#332f2d] self-start max-w-full">
              <StoreIcon
                className="w-3.5 h-3.5 text-[var(--color-brand-primary)] shrink-0"
                strokeWidth={1.75}
              />
              <span className="truncate">sellexplore.com/your-brand</span>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[220px] sm:min-h-[260px] lg:min-h-[290px] rounded-[14px] md:rounded-[20px] overflow-hidden ring-1 ring-inset ring-black/10 bg-[#f2f4f5]">
            <Image
              src="/image1.jpg"
              alt="Curated SellExplore storefront catalog"
              fill
              sizes="(max-width: 1024px) 100vw, 35vw"
              className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04]"
            />
            <div className="absolute bottom-3 left-3 max-w-[calc(100%-24px)] bg-white/90 backdrop-blur-md rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[-0.015em] text-ink tabular-nums">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[var(--color-brand-primary)] shrink-0"
              />
              <span className="truncate">164 orders · Store &amp; Ads</span>
            </div>
          </div>
        </motion.article>

        {/* Card 02 (5 cols on lg+) — Full-Bleed Obsidian Gallery Tile */}
        <motion.article
          {...motionProps(0.06)}
          className="group md:col-span-1 lg:col-span-5 rounded-[20px] md:rounded-[28px] overflow-hidden bg-[#332f2d] relative min-h-[300px] sm:min-h-[320px] flex flex-col justify-between p-5 sm:p-6"
        >
          <Image
            src="/image3.jpg"
            alt="Real-time order and inventory management"
            fill
            sizes="(max-width: 1024px) 100vw, 40vw"
            className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, rgba(10,10,10,0.92) 0%, rgba(10,10,10,0.48) 52%, rgba(10,10,10,0.2) 100%)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <span className="bg-white/15 backdrop-blur-md ring-1 ring-inset ring-white/25 rounded-full px-3 py-1 text-[11px] font-medium tracking-[-0.01em] text-white tabular-nums">
              02 · Live Orders
            </span>
          </div>

          <div className="relative z-10">
            <h3 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.03em] leading-[1.2] text-white text-balance">
              Orders and stock, always synced
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-[1.48] tracking-[-0.014em] text-white/80 text-pretty">
              Stock updates automatically on checkout while customer orders and
              delivery details stay organized.
            </p>

            <div className="mt-4 rounded-[14px] bg-white px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold tracking-[-0.015em] text-ink tabular-nums truncate">
                Order #2048 · Lagos
              </span>
              <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#16794f] shrink-0">
                <CheckCircle2Icon className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Paid</span>
              </span>
            </div>
          </div>
        </motion.article>

        {/* Card 03 (5 cols on lg+) — Tactile Settlement Studio Card */}
        <motion.article
          {...motionProps(0.1)}
          className="group md:col-span-1 lg:col-span-5 bg-[#FFF1F4] rounded-[20px] md:rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div>
            <div className="flex items-center gap-2.5 text-[11px] font-medium tracking-[-0.01em] text-[#332f2d] mb-3">
              <span className="tabular-nums text-ink font-semibold">03</span>
              <span aria-hidden="true" className="h-px flex-1 bg-[#ebebeb]" />
              <span>Payments</span>
            </div>

            <h3 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.03em] leading-[1.2] text-ink text-balance">
              Get paid without chasing receipts
            </h3>
            <p className="mt-2 text-[13.5px] leading-[1.5] tracking-[-0.015em] text-[#332f2d] text-pretty">
              Accept cards, transfers, and payment links — verified
              automatically and settled directly to your payout account.
            </p>
          </div>

          {/* Recessed Receipt & Photography Vignette */}
          <div className="rounded-[16px] md:rounded-[20px] bg-white/60 p-2.5 space-y-2.5">
            <div className="rounded-[12px] md:rounded-[14px] bg-white p-3.5 ring-1 ring-black/[0.04]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-medium text-[#6e6a68] tabular-nums">
                  Invoice #SE-892
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#eef8f3] px-2 py-0.5 text-[10.5px] font-semibold text-[#16794f]">
                  <CheckCircle2Icon className="w-3 h-3" strokeWidth={2} />
                  <span>Verified</span>
                </span>
              </div>
              <p className="text-[22px] font-semibold tracking-[-0.035em] leading-none text-ink tabular-nums">
                ₦148,500
              </p>
              <p className="mt-1.5 text-[11px] text-[#787574]">
                Instant settlement · Auto-verified
              </p>
            </div>

            <div className="relative h-20 w-full rounded-[10px] md:rounded-[12px] overflow-hidden ring-1 ring-inset ring-black/10 bg-white">
              <Image
                src="/image4.jpg"
                alt="Seamless merchant checkout and invoicing"
                fill
                sizes="(max-width: 1024px) 100vw, 30vw"
                className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(0,0,0,0.68) 0%, transparent 75%)",
                }}
              />
              <span className="absolute bottom-2 left-2.5 max-w-[calc(100%-20px)] truncate rounded-full bg-white/90 backdrop-blur-sm px-2.5 py-0.5 text-[10.5px] font-medium tracking-[-0.01em] text-ink">
                Card · Transfer · Invoices
              </span>
            </div>
          </div>
        </motion.article>

        {/* Card 04 (7 cols on lg+) — Editorial Insights & Explore Discovery */}
        <motion.article
          {...motionProps(0.14)}
          className="group md:col-span-2 lg:col-span-7 bg-[#E2FFF3] rounded-[20px] md:rounded-[28px] p-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
        >
          <div className="lg:col-span-5 relative min-h-[210px] sm:min-h-[250px] lg:min-h-[290px] rounded-[14px] md:rounded-[20px] overflow-hidden ring-1 ring-inset ring-black/10 bg-[#f2f4f5]">
            <Image
              src="/image6.jpg"
              alt="Featured stores and product insights on Explore"
              fill
              sizes="(max-width: 1024px) 100vw, 30vw"
              className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04]"
            />
            <div className="absolute bottom-3 left-3 max-w-[calc(100%-24px)] bg-white/90 backdrop-blur-md rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[-0.015em] text-ink">
              <StarIcon
                className="w-3 h-3 text-[var(--color-brand-primary)] fill-current shrink-0"
                strokeWidth={1.5}
              />
              <span className="truncate">Featured on Explore</span>
            </div>
          </div>

          <div className="lg:col-span-7 p-3.5 sm:p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2.5 text-[11px] font-medium tracking-[-0.01em] text-[#332f2d] mb-3">
                <span className="tabular-nums text-ink font-semibold">04</span>
                <span aria-hidden="true" className="h-px flex-1 bg-[#ebebeb]" />
                <span>Analytics &amp; Explore</span>
              </div>

              <h3 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.03em] leading-[1.2] text-ink text-balance">
                See what sells. Scale it.
              </h3>
              <p className="mt-2 text-[13.5px] sm:text-[14px] leading-[1.5] tracking-[-0.015em] text-[#332f2d] text-pretty">
                Track top products, store visits, and conversions at a glance.
              </p>
            </div>

            {/* Minimalist Sculptural Bar Rhythm Box */}
            <div className="rounded-[16px] bg-white/70 border border-black/[0.05] p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[12px] font-medium tracking-[-0.01em] text-[#332f2d]">
                  Weekly conversion
                </span>
                <span className="text-[12px] font-semibold tracking-[-0.01em] text-[var(--color-brand-primary)] tabular-nums">
                  +34%
                </span>
              </div>

              <div className="h-14 flex items-end gap-2" aria-hidden="true">
                {WEEKLY_BARS.map((bar, idx) => (
                  <div
                    key={idx}
                    style={{ height: bar.height }}
                    className={`flex-1 rounded-full transition-transform duration-300 group-hover:scale-y-[1.04] origin-bottom ${
                      bar.peak === "full"
                        ? "bg-[var(--color-brand-primary)]"
                        : bar.peak === "soft"
                          ? "bg-[var(--color-brand-primary)] opacity-70"
                          : "bg-[#d3d8d1]"
                    }`}
                  />
                ))}
              </div>
            </div>

            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium tracking-[-0.015em] text-ink hover:text-[var(--color-brand-primary)] active:scale-[0.96] transition-[color,transform] self-start group/link"
            >
              <span>Explore featured stores</span>
              <ArrowRightIcon
                className="w-3.5 h-3.5 transition-transform duration-150 group-hover/link:translate-x-0.5"
                strokeWidth={1.75}
              />
            </Link>
          </div>
        </motion.article>
      </div>
    </section>
  );
}
