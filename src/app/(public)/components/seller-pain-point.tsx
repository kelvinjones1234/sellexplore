"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  PackageIcon,
  StoreIcon,
  TrendingUpIcon,
} from "@/src/components/icons";

const CARD_IMAGE_TRANSITION =
  "object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04] motion-reduce:group-hover:scale-100";

export default function SellerPainPoint() {
  const prefersReducedMotion = useReducedMotion();

  const motionProps = (delay: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.15 },
          transition: {
            duration: 0.38,
            delay,
            ease: [0.23, 1, 0.32, 1] as const,
          },
        };

  return (
    <section
      id="scale"
      aria-labelledby="scale-heading"
      className="seller-pain-point lg:-ml-24 lg:pl-24 py-14 sm:py-20 md:py-[96px]"
      style={{ backgroundColor: "var(--color-terracotta-blush)" }}
    >
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 sm:gap-10 md:gap-12 px-3 sm:px-6 lg:px-8">
        <h2
          id="scale-heading"
          className="type-display max-w-[920px] mx-auto md:mx-0 text-center md:text-left uppercase text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-[var(--color-hero-dark-orange)] text-balance"
        >
          Everything you need{" "}
          <span className="block text-[var(--color-terracotta-muted)]">
            to sell and scale.
          </span>
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3 lg:gap-6">
          {/* Card 01 (Tall Left) — Storefront & Ads */}
          <motion.article
            {...motionProps(0)}
            className="group relative flex overflow-hidden rounded-[20px] md:rounded-[28px] min-h-[420px] sm:min-h-[460px] lg:h-[580px] outline outline-1 -outline-offset-1 outline-black/10 bg-[var(--color-espresso-scrim)]"
          >
            <Image
              src="/image1.jpg"
              alt="Nigerian merchant managing her SellExplore storefront on her phone"
              fill
              sizes="(max-width: 1024px) 100vw, 33vw"
              className={`${CARD_IMAGE_TRANSITION} object-[50%_18%]`}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: "var(--scale-scrim-warm)" }}
            />

            <div className="absolute inset-x-4 sm:inset-x-5 top-[53%] sm:top-[55%] z-10 flex items-center gap-3.5 rounded-[16px] md:rounded-[18px] bg-white/90 px-4 py-3.5 sm:px-5 sm:py-4 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.14)] text-[var(--color-hero-dark-orange)]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary)] text-white">
                <StoreIcon aria-hidden="true" className="h-[18px] w-[18px]" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--color-terracotta-muted)]">
                  Storefront &amp; Ads
                </span>
                <span className="truncate text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] leading-snug text-[var(--color-hero-dark-orange)]">
                  sellexplore.com/your-brand
                </span>
              </span>
              <CheckIcon
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary)]"
              />
            </div>

            <div className="relative z-10 mt-auto flex flex-col gap-2 p-5 sm:p-7 text-white">
              <span className="text-[11px] font-medium tracking-[0.08em] text-white/75 tabular-nums">
                01
              </span>
              <h3 className="text-[26px] sm:text-[32px] font-semibold leading-[1.0] tracking-[-0.035em] text-white text-balance">
                Sell beyond
                <br />
                your DMs.
              </h3>
              <p className="max-w-[300px] text-[13px] sm:text-[13.5px] leading-[1.52] tracking-[-0.014em] text-white/85 text-pretty">
                Launch a storefront in minutes, link ads straight to checkout,
                and get featured on Explore.
              </p>
            </div>
          </motion.article>

          {/* Column 2 (Stacked Pair) — Live Orders & Payments */}
          <div className="flex flex-col gap-4 sm:gap-5 lg:h-[580px] lg:gap-6">
            {/* Card 02 (Top Stacked) — Live Orders & Stock */}
            <motion.article
              {...motionProps(0.08)}
              className="group relative flex overflow-hidden rounded-[20px] md:rounded-[28px] min-h-[260px] lg:min-h-0 lg:flex-1 outline outline-1 -outline-offset-1 outline-black/10 bg-[var(--color-espresso-scrim)]"
            >
              <Image
                src="/image3.jpg"
                alt="Merchant syncing live customer orders and stock on a tablet"
                fill
                sizes="(max-width: 1024px) 100vw, 33vw"
                className={`${CARD_IMAGE_TRANSITION} object-[50%_20%]`}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ background: "var(--scale-scrim-warm)" }}
              />

              <span className="absolute left-4 top-4 sm:left-5 sm:top-5 z-10 inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-2 text-[11px] font-medium tracking-[-0.01em] backdrop-blur-md text-[var(--color-hero-dark-orange)] shadow-[0_2px_10px_rgba(0,0,0,0.10)] tabular-nums">
                <PackageIcon
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-primary)]"
                />
                <span>Order #2048 · Stock synced</span>
              </span>

              <div className="relative z-10 mt-auto flex flex-col gap-1.5 p-5 sm:p-7 text-white">
                <span className="text-[11px] font-medium tracking-[0.08em] text-white/75 tabular-nums">
                  02
                </span>
                <h3 className="text-[22px] sm:text-[26px] font-semibold leading-[1.02] tracking-[-0.035em] text-white text-balance">
                  Orders and stock, synced.
                </h3>
                <p className="max-w-[300px] text-[13px] leading-[1.52] tracking-[-0.014em] text-white/85 text-pretty">
                  Stock updates automatically on checkout while customer orders
                  and delivery details stay organized.
                </p>
              </div>
            </motion.article>

            {/* Card 03 (Bottom Stacked) — Payments & Settlements */}
            <motion.article
              {...motionProps(0.14)}
              className="group relative flex overflow-hidden rounded-[20px] md:rounded-[28px] min-h-[260px] lg:min-h-0 lg:flex-1 outline outline-1 -outline-offset-1 outline-black/10 bg-[var(--color-espresso-scrim)]"
            >
              <Image
                src="/image4.jpg"
                alt="Customer completing a seamless online card payment"
                fill
                sizes="(max-width: 1024px) 100vw, 33vw"
                className={`${CARD_IMAGE_TRANSITION} object-center`}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ background: "var(--scale-scrim-warm)" }}
              />

              <span className="absolute left-4 top-4 sm:left-5 sm:top-5 z-10 inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-2 text-[11px] font-medium tracking-[-0.01em] backdrop-blur-md text-[var(--color-hero-dark-orange)] shadow-[0_2px_10px_rgba(0,0,0,0.10)] tabular-nums">
                <CheckCircle2Icon
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-primary)]"
                />
                <span>₦148,500 · Auto-verified</span>
              </span>

              <div className="relative z-10 mt-auto flex flex-col gap-1.5 p-5 sm:p-7 text-white">
                <span className="text-[11px] font-medium tracking-[0.08em] text-white/75 tabular-nums">
                  03
                </span>
                <h3 className="text-[22px] sm:text-[26px] font-semibold leading-[1.02] tracking-[-0.035em] text-white text-balance">
                  Get paid without
                  <br />
                  chasing receipts.
                </h3>
                <p className="max-w-[300px] text-[13px] leading-[1.52] tracking-[-0.014em] text-white/85 text-pretty">
                  Accept cards, transfers, and payment links — verified
                  automatically and settled to your bank.
                </p>
              </div>
            </motion.article>
          </div>

          {/* Card 04 (Tall Right) — Analytics & Explore */}
          <motion.article
            {...motionProps(0.2)}
            className="group relative flex overflow-hidden rounded-[20px] md:rounded-[28px] min-h-[420px] sm:min-h-[460px] lg:h-[580px] outline outline-1 -outline-offset-1 outline-black/10 bg-[var(--color-obsidian-scrim)]"
          >
            <Image
              src="/image6.jpg"
              alt="Business owner reviewing store performance and analytics"
              fill
              sizes="(max-width: 1024px) 100vw, 33vw"
              className={`${CARD_IMAGE_TRANSITION} object-[58%_45%]`}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: "var(--scale-scrim-obsidian)" }}
            />

            <div className="absolute inset-x-5 sm:inset-x-6 top-[14%] sm:top-[16%] z-10 flex flex-col items-center gap-1.5 rounded-full bg-white/90 px-5 py-3.5 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.18)] text-[var(--color-hero-dark-orange)]">
              <span className="flex items-center gap-4 sm:gap-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-brand-primary)] text-white">
                  <TrendingUpIcon aria-hidden="true" className="h-5 w-5" />
                </span>
                <ArrowRightIcon
                  aria-hidden="true"
                  className="h-4 w-4 text-[var(--color-hero-dark-orange)]"
                />
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-hero-dark-orange)] text-[13px] font-semibold tracking-[-0.02em] text-white tabular-nums">
                  +34%
                </span>
              </span>
              <span className="text-[10.5px] font-medium tracking-[-0.01em] text-[var(--color-slate-ink)]">
                Weekly conversion
              </span>
            </div>

            <div className="relative z-10 mt-auto flex flex-col gap-2 p-5 sm:p-7 text-white">
              <span className="text-[11px] font-medium tracking-[0.08em] text-white/75 tabular-nums">
                04
              </span>
              <h3 className="text-[26px] sm:text-[32px] font-semibold leading-[1.0] tracking-[-0.035em] text-white text-balance">
                See what sells.
                <br />
                Scale it.
              </h3>
              <p className="max-w-[300px] text-[13px] sm:text-[13.5px] leading-[1.52] tracking-[-0.014em] text-white/85 text-pretty">
                Track top products, store visits, and conversions — and get
                discovered on Explore.
              </p>
              <Link
                href="/explore"
                className="group/link mt-1 inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-full bg-white/15 pl-4 pr-3.5 text-[12.5px] font-medium tracking-[-0.015em] text-white backdrop-blur-md ring-1 ring-inset ring-white/25 hover:bg-white/25 active:scale-[0.96] transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-obsidian-scrim)]"
              >
                <span>Explore featured stores</span>
                <ArrowUpRightIcon
                  aria-hidden="true"
                  className="h-3.5 w-3.5 transition-transform duration-150 ease-out group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
                />
              </Link>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
