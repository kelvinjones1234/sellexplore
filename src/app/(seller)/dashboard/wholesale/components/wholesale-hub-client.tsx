"use client";

import React, { useState } from "react";
import { LayersIcon, StoreIcon } from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import type { SellerWholesaleHubData } from "@/src/lib/wholesale/hub-data";
import WholesalerTab from "./wholesaler-tab";
import ResellerTab from "./reseller-tab";

interface WholesaleHubClientProps {
  initialData: SellerWholesaleHubData;
  initialTab: "wholesaler" | "reseller";
}

export default function WholesaleHubClient({
  initialData,
  initialTab,
}: WholesaleHubClientProps) {
  const [activeTab, setActiveTab] = useState<"wholesaler" | "reseller">(
    initialTab,
  );
  const [resellerClonedCount, setResellerClonedCount] = useState(
    initialData.resellerAccess.currentClonedCount,
  );
  const [resellerLinksCount, setResellerLinksCount] = useState(
    initialData.connectedResellers.length,
  );

  const serverNowMs = Number.isFinite(Date.parse(initialData.serverNowIso))
    ? Date.parse(initialData.serverNowIso)
    : 0;

  const handleTabChange = (nextTab: "wholesaler" | "reseller") => {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      window.history.replaceState(
        null,
        "",
        `${url.pathname}?${url.searchParams.toString()}`,
      );
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 pt-4 md:pt-7 pb-[calc(32px+env(safe-area-inset-bottom))] space-y-5 md:space-y-6 min-w-0">
      <DashboardPageHeader
        title="Wholesale"
        subtitle="Supply resellers with your catalog or manage suppliers you resell."
        stackActionsOnMobile
        actions={
          <div
            role="tablist"
            aria-label="Wholesale mode"
            className="w-full sm:w-auto grid grid-cols-2 sm:inline-grid gap-1 p-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)]"
          >
            <button
              type="button"
              id="wholesale-tab-wholesaler"
              role="tab"
              aria-selected={activeTab === "wholesaler"}
              aria-controls="wholesale-panel-wholesaler"
              onClick={() => handleTabChange("wholesaler")}
              className={`min-h-[40px] sm:min-h-[34px] px-3 sm:px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                activeTab === "wholesaler"
                  ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)]"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <StoreIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="sm:hidden truncate">Supply</span>
              <span className="hidden sm:inline truncate">Supply Resellers</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-medium tabular-nums shrink-0 leading-none ${
                  activeTab === "wholesaler"
                    ? "bg-white/20 text-white"
                    : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                }`}
              >
                {resellerLinksCount}
              </span>
            </button>

            <button
              type="button"
              id="wholesale-tab-reseller"
              role="tab"
              aria-selected={activeTab === "reseller"}
              aria-controls="wholesale-panel-reseller"
              onClick={() => handleTabChange("reseller")}
              className={`min-h-[40px] sm:min-h-[34px] px-3 sm:px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                activeTab === "reseller"
                  ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)]"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <LayersIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="sm:hidden truncate">Imported</span>
              <span className="hidden sm:inline truncate">Imported Catalogs</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-medium tabular-nums shrink-0 leading-none ${
                  activeTab === "reseller"
                    ? "bg-white/20 text-white"
                    : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                }`}
              >
                {resellerClonedCount}
              </span>
            </button>
          </div>
        }
      />

      {activeTab === "wholesaler" ? (
        <div
          role="tabpanel"
          id="wholesale-panel-wholesaler"
          aria-labelledby="wholesale-tab-wholesaler"
        >
          <WholesalerTab
            store={initialData.store}
            cloneUrl={initialData.cloneUrl}
            clonePath={initialData.clonePath}
            initialProducts={initialData.wholesalerProducts}
            initialResellers={initialData.connectedResellers}
            onResellersCountChange={setResellerLinksCount}
          />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="wholesale-panel-reseller"
          aria-labelledby="wholesale-tab-reseller"
        >
          <ResellerTab
            isSuspended={initialData.store.isSuspended}
            initialAccess={initialData.resellerAccess}
            initialWholesalers={initialData.connectedWholesalers}
            serverNowMs={serverNowMs}
            onClonedCountChange={setResellerClonedCount}
          />
        </div>
      )}
    </div>
  );
}
