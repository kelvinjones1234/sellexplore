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

const GetStartedButton = ({
  color = "bg-[#FF6F00]",
  height = "py-3",
  weight = "font-semibold",
  children,
  width = "w-auto",
}: GetStartedButtonProps) => {
  const handleScrollToPricing = () => {
    setTimeout(() => {
      const pricingSection = document.getElementById("pricing");
      if (pricingSection) {
        pricingSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 0);
  };

  return (
    <div className="flex flex-col font-bold xs:flex-row items-center gap-y-4 gap-x-4">
      <button
        onClick={handleScrollToPricing}
        /* FIX: Removed transition-all. 
           Used transition-[transform,shadow,opacity] to keep the button hover 
           effects smooth without animating the theme color swap.
        */
        className={`my-3 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 
             text-sm sm:text-base md:text-lg font-medium 
             bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] 
             shadow-md hover:bg-[var(--color-brand-hover)] hover:shadow-lg 
             transition-[transform,shadow,opacity,filter] duration-300 group`}
      >
        {children || (
          <>
            Get started for free
            <ArrowRightIcon className="w-5 h-5 ml-1 transition-transform duration-200 group-hover:translate-x-1" />
          </>
        )}
      </button>

      <Link href="/signin">
        <div
          /* FIX: Removed transition-all.
             Targeted specific properties for the hover border/shadow effect.
          */
          className={`my-3 inline-flex items-center justify-center rounded-full px-6 py-3
               text-sm sm:text-base md:text-lg font-medium
               border border-[var(--color-border-default)] 
               text-black bg-white
               hover:border-[var(--color-brand-primary)] 
               transition-[border-color,shadow,transform,box-shadow] duration-300 shadow-sm hover:shadow-md`}
        >
          Sign in
        </div>
      </Link>
    </div>
  );
};

export default GetStartedButton;
