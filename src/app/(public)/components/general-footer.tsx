"use client";

import Image from "next/image";
import Link from "next/link";
import {
  InstagramIcon,
  LinkedinIcon,
  TwitterIcon,
} from "@/src/components/icons";

const PRODUCT_LINKS = [
  "Store Links",
  "Orders & Customers",
  "Payments & Invoices",
  "Invoice Links",
  "Explore Marketplace",
  "Deliveries",
];

const LEARN_LINKS = [
  "Why SellExplore",
  "About",
  "Pricing",
  "Blog",
  "Help Articles",
  "Privacy Policy",
];

const GeneralFooter = () => {
  return (
    <footer className="relative w-full overflow-hidden bg-[var(--color-brand-primary)] text-white">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:pl-24 lg:pr-8">
        {/* Hero: copy and CTAs on the left, storefront image on the right */}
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
            <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-[20px] md:rounded-[28px] overflow-hidden ring-1 ring-inset ring-black/10 bg-white/10">
              <Image
                src="/image1.jpg"
                alt="Curated SellExplore storefront catalog"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-[50%_20%]"
              />
            </div>
          </div>
        </div>

        {/* Footer directory */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-8 py-10 sm:py-14 type-body">
          <div className="col-span-2 lg:col-span-6">
            <h3 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.05em] text-white mb-2.5">
              sellexplore
              <span className="text-[var(--color-brand-wash)]">.</span>
            </h3>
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
                <li key={item}>
                  <Link
                    href={item === "Pricing" ? "/#pricing" : "/"}
                    className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors"
                  >
                    {item}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar (bottom padding clears the mobile and tablet floating nav) */}
        <div className="border-t border-white/25 pt-5 pb-24 lg:pb-6 flex flex-col sm:flex-row items-center justify-between gap-3 type-caption text-white">
          <p>© 2026 SellExplore Inc.</p>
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
