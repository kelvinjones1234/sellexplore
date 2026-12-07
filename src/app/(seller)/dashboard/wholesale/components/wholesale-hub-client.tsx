"use client";

import React, { useState } from "react";
import {
  BadgeCheckIcon,
  LayersIcon,
  MessageCircleIcon,
  StoreIcon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { buildWholesalerRequestWhatsAppUrl } from "@/src/lib/wholesale/format";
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
  const isApprovedWholesaler = initialData.store.isApprovedWholesaler;
  const [activeTab, setActiveTab] = useState<"wholesaler" | "reseller">(
    isApprovedWholesaler ? initialTab : "reseller",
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
    if (!isApprovedWholesaler && nextTab === "wholesaler") return;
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

  const requestAccessHref = buildWholesalerRequestWhatsAppUrl({
    storeName: initialData.store.storeName,
    storeSlug: initialData.store.slug,
  });

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 pt-4 md:pt-7 pb-[calc(32px+env(safe-area-inset-bottom))] space-y-5 md:space-y-6 min-w-0">
      <DashboardPageHeader
        title="Wholesale"
        subtitle={
          isApprovedWholesaler
            ? "Supply resellers with your catalog or manage suppliers you resell."
            : "Manage cloned catalogs from approved SellExplore wholesalers."
        }
        stackActionsOnMobile
        actions={
          isApprovedWholesaler ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 w-full sm:w-auto">
              <span className="self-start sm:self-center inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--dash-brand)] text-white text-[11px] font-medium shrink-0">
                <BadgeCheckIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Verified Wholesaler</span>
              </span>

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
                        ? "bg-[var(--dash-brand-hover)] text-white"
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
                  <span className="sm:hidden truncate">Cloned</span>
                  <span className="hidden sm:inline truncate">Cloned Catalogs</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-medium tabular-nums shrink-0 leading-none ${
                      activeTab === "reseller"
                        ? "bg-[var(--dash-brand-hover)] text-white"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    {resellerClonedCount}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <span className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[12px] font-medium text-[var(--dash-ink-secondary)] tabular-nums">
              <LayersIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" aria-hidden="true" />
              <span>Cloned Catalogs</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[11px] text-[var(--dash-ink)] leading-none">
                {resellerClonedCount}
              </span>
            </span>
          )
        }
      />

      {isApprovedWholesaler && activeTab === "wholesaler" ? (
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
          role={isApprovedWholesaler ? "tabpanel" : undefined}
          id="wholesale-panel-reseller"
          aria-labelledby={
            isApprovedWholesaler ? "wholesale-tab-reseller" : undefined
          }
          className="space-y-5"
        >
          <ResellerTab
            isSuspended={initialData.store.isSuspended}
            initialAccess={initialData.resellerAccess}
            initialWholesalers={initialData.connectedWholesalers}
            serverNowMs={serverNowMs}
            onClonedCountChange={setResellerClonedCount}
          />

          {!isApprovedWholesaler && (
            <section
              aria-label="Request wholesaler access"
              className="dash-card shadow-none p-4 sm:p-5 bg-[var(--dash-surface)] border border-[var(--dash-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 min-w-0"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-brand)] flex items-center justify-center shrink-0">
                  <StoreIcon className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <h2 className="dash-item-title">
                    Supply Resellers on SellExplore?
                  </h2>
                  <p className="dash-body-sm">
                    Wholesaler access is vetted and approved by SellExplore. Request approval to let resellers clone your products with live stock sync.
                  </p>
                </div>
              </div>

              <a
                href={requestAccessHref}
                target="_blank"
                rel="noopener noreferrer"
                className="dash-btn-secondary min-h-[44px] sm:min-h-[38px] px-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 shrink-0"
              >
                <MessageCircleIcon
                  className="w-4 h-4 text-[var(--dash-success)] shrink-0"
                  aria-hidden="true"
                />
                <span>Request Wholesaler Access on WhatsApp</span>
              </a>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
