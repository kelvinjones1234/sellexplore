"use client";

import React from "react";
import { ArrowRightIcon } from "@/src/components/icons";

interface DiscountsTabProps {
  onNavigateTab?: (tab: string) => void;
}

const DiscountsTab: React.FC<DiscountsTabProps> = ({ onNavigateTab }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/illustrations/add-product.svg"
        alt=""
        aria-hidden="true"
        width={800}
        height={739}
        className="w-full max-w-[200px] sm:max-w-[240px] h-auto"
      />

      <h3 className="dash-section-title mt-5">Store-wide discounts coming soon</h3>
      <p className="dash-body-sm mt-1.5 max-w-md">
        You can already set markdown sale prices directly on individual products
        or create percentage and fixed promo codes under Coupons.
      </p>

      {onNavigateTab && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab("products")}
            className="dash-btn-secondary h-9 px-4 inline-flex items-center gap-1.5"
          >
            <span>Edit product prices</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("coupons")}
            className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-1.5"
          >
            <span>Manage coupons</span>
            <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
};

export default DiscountsTab;
