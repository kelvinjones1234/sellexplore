import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRightIcon } from "@/src/components/icons";

const OrangePattern = () => {
  return (
    <section className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
      <div className="card-elevated p-6 sm:p-10 lg:p-12 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-10 items-center">
        <div className="md:col-span-7 flex flex-col items-center md:items-start text-center md:text-left">
          <h2 className="text-[clamp(1.5rem,1.2rem+1.2vw,2.25rem)] font-bold tracking-[-0.04em] leading-[1.15] text-ink">
            Launch your store in{" "}
            <span className="text-[var(--color-brand-primary)]">5 minutes</span>
          </h2>
          <p className="mt-2.5 sm:mt-3.5 type-body-lg max-w-[500px] text-[var(--color-muted-gray)]">
            Keep selling on WhatsApp, Instagram, and X — while SellExplore
            handles orders, payments, and stock.
          </p>
          <Link
            href="/signup"
            className="btn-brand-pill mt-5 h-11 sm:h-12 px-5 sm:px-6 type-body font-medium hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-1.5 group active:scale-[0.96] transition-[transform,background-color]"
          >
            <span>Start selling free</span>
            <ChevronRightIcon
              className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150"
              strokeWidth={2}
            />
          </Link>
        </div>

        <div className="md:col-span-5 flex justify-center">
          <Image
            src="/patternimage.png"
            alt="SellExplore brand pattern"
            height={280}
            width={280}
            className="object-contain w-full max-w-[180px] sm:max-w-[260px] h-auto"
          />
        </div>
      </div>
    </section>
  );
};

export default OrangePattern;
