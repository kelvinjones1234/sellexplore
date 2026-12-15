"use client";

import Link from "next/link";
import { RiffLogo } from "@/src/components/riff-logo";
import {
  InstagramIcon,
  LinkedinIcon,
  PlayIcon,
  TwitterIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";

const PRODUCT_LINKS = [
  "Store Links",
  "Orders & Customers",
  "Payments & Invoices",
  "Invoice Links",
  "Explore Marketplace",
  "Deliveries",
];

const LEARN_LINKS = [
  { label: "Why Riff", href: "/about" },
  { label: "About", href: "/about" },
  { label: "Pricing", href: "/#pricing" },
  { label: "Help Articles", href: "/#faq" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
] as const;

const GeneralFooter = () => {
  const { showToast } = useToast();

  return (
    <footer className="relative w-full overflow-hidden bg-[var(--color-brand-primary)] text-white">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:pl-24 lg:pr-8">
        {/* Hero: copy and CTAs on the left, video preview on the right */}
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center pt-10 sm:pt-16 lg:pt-20 pb-10 sm:pb-16 border-b border-white/25">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center rounded-full bg-white/15 px-3.5 py-1.5 mb-5 type-caption font-medium">
              Store · Ads · Payments · Explore
            </div>
            <h2 className="type-display uppercase text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-white max-w-[540px] text-balance">
              Your store is ready in minutes.
            </h2>
            <p className="type-body mt-4 max-w-[440px] text-white/90">
              Launch your store, run ads, accept payments, and track orders —
              all in one place.
            </p>

            <div className="mt-7 sm:mt-9 flex flex-col sm:flex-row gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-1.5 h-12 sm:h-[52px] px-6 rounded-full bg-white text-[var(--color-brand-primary)] type-body font-semibold hover:bg-[#FFF3EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-brand-primary)] active:scale-[0.96] transition-[transform,background-color] group"
              >
                <span>Start selling free</span>
              </Link>
              <Link
                href="/explore"
                className="inline-flex items-center justify-center h-12 sm:h-[52px] px-6 rounded-full border border-white/60 text-white type-body font-medium hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-brand-primary)] active:scale-[0.96] transition-[transform,background-color]"
              >
                Browse Explore
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <button
              type="button"
              onClick={() =>
                showToast(
                  "Walkthrough video",
                  "Our product walkthrough video is coming soon.",
                  "info",
                )
              }
              aria-label="Product walkthrough video — coming soon"
              className="group relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-[20px] md:rounded-[28px] overflow-hidden bg-[var(--color-hero-dark-orange)] flex flex-col items-center justify-center gap-3.5 sm:gap-4 p-6 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-brand-primary)]"
            >
              <span className="inline-flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-white text-[var(--color-brand-primary)] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105 group-active:scale-[0.96] motion-reduce:transform-none">
                <PlayIcon
                  className="w-5 h-5 sm:w-6 sm:h-6 translate-x-[1.5px]"
                  aria-hidden="true"
                />
              </span>

              <span className="flex flex-col items-center gap-1">
                <span className="text-[14px] sm:text-[15px] font-semibold leading-[1.3] tracking-[-0.02em] text-white">
                  Coming soon
                </span>
                <span className="text-[12px] sm:text-[13px] font-normal leading-[1.4] tracking-[-0.014em] text-[#E5CFC6]">
                  Product walkthrough video
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Footer directory */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-8 py-10 sm:py-14 type-body">
          <div className="col-span-2 lg:col-span-6">
            <Link
              href="/"
              aria-label="Riff Home"
              className="inline-flex items-center mb-3 rounded-[12px] p-1 -ml-1 active:scale-[0.96] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-brand-primary)]"
            >
              <RiffLogo variant="white" size="xl" />
            </Link>
            <p className="type-body-sm text-white max-w-xs">
              Sell online, manage orders, and get paid faster.
            </p>
          </div>

          <div className="lg:col-span-3">
            <h4 className="type-caption font-medium text-white mb-3">
              PRODUCTS
            </h4>
            <ul className="space-y-2 text-white">
              {PRODUCT_LINKS.map((item) => (
                <li key={item}>
                  <Link
                    href="/explore"
                    className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors"
                  >
                    {item}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h4 className="type-caption font-medium text-white mb-3">LEARN</h4>
            <ul className="space-y-2 text-white">
              {LEARN_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar (bottom padding clears the mobile and tablet floating nav) */}
        <div className="border-t border-white/25 pt-5 pb-24 lg:pb-6 flex flex-col sm:flex-row items-center justify-between gap-3 type-caption text-white">
          <p>© 2026 Riff Commerce.</p>
          <div className="flex items-center gap-2.5">
            <a
              href="#"
              aria-label="Twitter"
              className="w-10 h-10 rounded-full border border-white/50 flex items-center justify-center text-white hover:bg-white/15 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-[background-color,transform]"
            >
              <TwitterIcon className="w-4 h-4" strokeWidth={1.5} />
            </a>
            <a
              href="#"
              aria-label="Instagram"
              className="w-10 h-10 rounded-full border border-white/50 flex items-center justify-center text-white hover:bg-white/15 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-[background-color,transform]"
            >
              <InstagramIcon className="w-4 h-4" strokeWidth={1.5} />
            </a>
            <a
              href="#"
              aria-label="LinkedIn"
              className="w-10 h-10 rounded-full border border-white/50 flex items-center justify-center text-white hover:bg-white/15 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-[background-color,transform]"
            >
              <LinkedinIcon className="w-4 h-4" strokeWidth={1.5} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default GeneralFooter;
