import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  CompassIcon,
  LayersIcon,
  PackageIcon,
  ShoppingCartIcon,
} from "@/src/components/icons";
import { canonicalUrl } from "@/src/lib/seo/config";
import { buildFallbackOgImage } from "@/src/lib/seo/metadata";

const TITLE = "About Riff";
const DESCRIPTION =
  "Learn how Riff Commerce helps Nigerian merchants launch instant storefronts, sync live wholesale stock, accept NGN payments, and grow on Explore.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: canonicalUrl("/about"),
  },
  openGraph: {
    title: `${TITLE} | Riff`,
    description: DESCRIPTION,
    url: canonicalUrl("/about"),
    images: [buildFallbackOgImage(`${TITLE} — Riff`)],
  },
};

const PILLARS = [
  {
    icon: ShoppingCartIcon,
    title: "Instant storefronts in minutes",
    description:
      "Every merchant gets a clean, mobile-first storefront at theirbrand.riff.shop with zero coding required, built for fast browsing and high-converting checkout.",
  },
  {
    icon: LayersIcon,
    title: "Live wholesale stock sync",
    description:
      "Retailers can clone verified wholesale products straight to their store with automatic inventory sync, while suppliers expand reach without manual spreadsheets.",
  },
  {
    icon: PackageIcon,
    title: "Direct NGN payments and WhatsApp orders",
    description:
      "Accept card, bank transfer, and USSD via Paystack with direct settlement to your Nigerian bank account, or let customers check out in one tap on WhatsApp.",
  },
  {
    icon: CompassIcon,
    title: "Built-in Explore discovery",
    description:
      "Your storefront stays 100% yours, while Riff Explore connects your catalog with shoppers actively searching for trusted local brands by category.",
  },
] as const;

const PRINCIPLES = [
  "No registered business required to launch your first store",
  "Mobile-native checkout tuned for low-friction Nigerian payments",
  "Clear, predictable plans: start free and upgrade only as you grow",
  "Full ownership of your customer relationships, orders, and brand",
] as const;

/* No cards: structure comes from whitespace and hairline dividers */
const SECTION =
  "border-t border-[var(--color-ink-black)]/10 pt-10 sm:pt-14 lg:pt-16";
const H2 =
  "text-[clamp(1.5rem,1.1rem+1.2vw,2.25rem)] font-semibold leading-[1.1] tracking-[-0.04em] text-[var(--color-ink-black)] text-balance";
const BODY =
  "text-[14px] sm:text-[15px] leading-[1.6] tracking-[-0.014em] text-[var(--color-muted-gray)] text-pretty";
const PILL_FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2";

export default function AboutPage() {
  return (
    <div className="py-10 sm:py-16 lg:py-24">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-20 lg:space-y-24">
        {/* Hero */}
        <section>
          <div className="max-w-[820px]">
            <h1 className="text-[clamp(2rem,1.2rem+3.2vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-[var(--color-ink-black)] text-balance">
              Commerce infrastructure built for how modern brands actually sell.
            </h1>

            <p className="mt-5 sm:mt-7 max-w-[620px] text-[15px] sm:text-[18px] leading-[1.6] tracking-[-0.015em] text-[var(--color-muted-gray)] text-pretty">
              Riff brings together an instant online storefront, live wholesale
              catalog syncing, direct NGN payments, and customer discovery in
              one calm, fast workspace, so independent sellers spend less time
              juggling DMs and more time shipping orders.
            </p>

            <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row gap-3">
              <Link
                href="/signup"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-full bg-[var(--color-brand-primary)] text-white text-[14px] font-semibold tracking-[-0.014em] hover:bg-[var(--color-brand-hover)] active:scale-[0.96] transition-[background-color,transform] ${PILL_FOCUS}`}
              >
                <span>Start selling free</span>
                <ArrowRightIcon className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/explore"
                className={`inline-flex items-center justify-center min-h-[48px] px-6 rounded-full border border-[var(--color-ink-black)]/15 text-[var(--color-ink-black)] text-[14px] font-semibold tracking-[-0.014em] hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[background-color,transform] ${PILL_FOCUS}`}
              >
                Browse Explore
              </Link>
            </div>
          </div>
        </section>

        {/* Platform: sticky intro + 2x2 capability grid */}
        <section aria-labelledby="about-pillars-heading" className={SECTION}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-24">
                <h2 id="about-pillars-heading" className={H2}>
                  Everything your store needs, connected
                </h2>
                <p className={`mt-4 max-w-[340px] ${BODY}`}>
                  Designed from the ground up for speed on mobile and clarity on
                  desktop.
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-10 sm:gap-y-14">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div key={pillar.title}>
                    <Icon
                      className="w-6 h-6 text-[var(--color-brand-primary)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h3 className="mt-4 text-[17px] sm:text-[18px] font-semibold leading-[1.25] tracking-[-0.025em] text-[var(--color-ink-black)] text-balance">
                      {pillar.title}
                    </h3>
                    <p className={`mt-2.5 ${BODY}`}>{pillar.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Principles */}
        <section className={SECTION}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-4">
              <h2 className={H2}>Why merchants choose Riff</h2>
              <p className={`mt-4 max-w-[340px] ${BODY}`}>
                Selling online shouldn&apos;t require stitching together five
                different apps. Riff keeps your catalog, orders, and payouts in
                sync.
              </p>
            </div>

            <ul className="lg:col-span-8 divide-y divide-[var(--color-ink-black)]/10 border-y border-[var(--color-ink-black)]/10">
              {PRINCIPLES.map((item) => (
                <li key={item} className="flex items-start gap-4 py-5">
                  <span className="mt-px w-6 h-6 rounded-full bg-[var(--color-brand-primary)] text-white flex items-center justify-center shrink-0">
                    <CheckIcon
                      className="w-3.5 h-3.5"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-[15px] sm:text-[16px] leading-[1.5] tracking-[-0.014em] text-[var(--color-ink-black)]">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Terms + Privacy */}
        <section className={SECTION}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 lg:items-center">
            <div className="lg:col-span-8 max-w-[560px]">
              <h2 className={H2}>Clear terms and privacy by default</h2>
              <p className={`mt-4 ${BODY}`}>
                Review how we protect merchant and shopper data, and the terms
                that govern storefronts and payments on Riff.
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:justify-end gap-3">
              <Link
                href="/terms"
                className={`inline-flex items-center justify-center min-h-[48px] px-6 rounded-full border border-[var(--color-ink-black)]/15 text-[14px] font-semibold text-[var(--color-ink-black)] hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[background-color,transform] ${PILL_FOCUS}`}
              >
                Terms of Service
              </Link>
              <Link
                href="/privacy"
                className={`inline-flex items-center justify-center min-h-[48px] px-6 rounded-full border border-[var(--color-ink-black)]/15 text-[14px] font-semibold text-[var(--color-ink-black)] hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[background-color,transform] ${PILL_FOCUS}`}
              >
                Privacy Policy
              </Link>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section
          className={`${SECTION} flex flex-col md:flex-row md:items-center md:justify-between gap-8 md:gap-12`}
        >
          <div className="max-w-[560px]">
            <h2 className={H2}>Open your store today</h2>
            <p className={`mt-3 ${BODY}`}>
              Start free, add your products, and share your storefront link in
              minutes.
            </p>
          </div>
          <Link
            href="/signup"
            className={`inline-flex items-center justify-center gap-2 min-h-[52px] px-7 rounded-full bg-[var(--color-ink-black)] text-white text-[14px] font-semibold tracking-[-0.014em] hover:bg-[var(--color-slate-ink)] active:scale-[0.96] transition-[background-color,transform] shrink-0 w-full md:w-auto ${PILL_FOCUS}`}
          >
            <span>Start selling free</span>
            <ArrowRightIcon className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
