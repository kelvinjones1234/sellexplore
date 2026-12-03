"use client";

import React from "react";
import { ArrowRightIcon, PercentIcon } from "@/src/components/icons";
import { CatalogEmptyState } from "./catalog-primitives";

interface DiscountsTabProps {
  onNavigateTab?: (tab: string) => void;
}

const DiscountsTab: React.FC<DiscountsTabProps> = ({ onNavigateTab }) => {
  return (
    <CatalogEmptyState
      icon={<PercentIcon className="w-5 h-5" strokeWidth={1.6} />}
      title="Store-wide discounts coming soon"
      description="You can already set markdown sale prices directly on individual products or create percentage and fixed promo codes under Coupons."
      action={
        onNavigateTab && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab("products")}
              className="dash-btn-secondary shadow-none h-9 px-4 inline-flex items-center gap-1.5"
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
        )
      }
    />
  );
};

export default DiscountsTab;
