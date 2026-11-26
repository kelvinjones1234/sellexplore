"use client";

import React from "react";
import Link from "next/link";
import { ArrowRightIcon } from "@/src/components/icons";

interface GetStartedButtonProps {
  color?: string;
  height?: string;
  weight?: string;
  children?: React.ReactNode;
  width?: string;
}

const GetStartedButton = ({ children }: GetStartedButtonProps) => {
  const handleScrollToPricing = () => {
    const pricingSection = document.getElementById("pricing");
    if (pricingSection) {
      pricingSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="flex flex-row items-center justify-center gap-2 sm:gap-3 w-full sm:w-auto">
      <button
        type="button"
        onClick={handleScrollToPricing}
        className="btn-brand-pill h-11 sm:h-12 px-5 sm:px-6 type-body font-medium hover:bg-[var(--color-brand-hover)] active:scale-[0.96] transition-[transform,background-color] inline-flex items-center justify-center gap-1.5 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      >
        {children || (
          <>
            <span>Start selling free</span>
            <ArrowRightIcon
              className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
              strokeWidth={1.75}
            />
          </>
        )}
      </button>

      <Link
        href="/signin"
        className="pill-control h-11 sm:h-12 px-5 sm:px-6 type-body font-medium text-ink hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[transform,background-color] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      >
        Sign in
      </Link>
    </div>
  );
};

export default GetStartedButton;
