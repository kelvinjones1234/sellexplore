"use client";

import React from "react";
import Link from "next/link";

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
        className="btn-brand-pill h-11 sm:h-12 px-5 sm:px-6 type-body font-medium hover:bg-[var(--color-brand-hover)] active:scale-[0.96] transition-[transform,background-color] inline-flex items-center justify-center gap-1.5 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-hero-dark-orange)]"
      >
        {children || <span>Start selling free</span>}
      </button>

      <Link
        href="/signin"
        className="pill-control h-11 sm:h-12 px-5 sm:px-6 type-body font-medium text-ink hover:bg-[var(--color-canvas-mist)] active:scale-[0.96] transition-[transform,background-color] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-hero-dark-orange)]"
      >
        Sign in
      </Link>
    </div>
  );
};

export default GetStartedButton;
