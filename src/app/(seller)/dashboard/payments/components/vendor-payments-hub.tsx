"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRightIcon,
  BanknoteIcon,
  ClockIcon,
  Loader2Icon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  XIcon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { useToast } from "@/src/context/toast-context";
import { getVendorSettlementsDashboardAction } from "@/src/actions/vendor-payouts.actions";
import type { VendorPaystackSubaccountDTO } from "@/src/lib/payments/paystack/subaccounts.service";
import type {
  VendorSettlementRowDTO,
  VendorSettlementSummaryDTO,
} from "@/src/lib/payments/paystack/settlements.query";
import type { OrderPaymentAttemptStatusValue } from "@/src/lib/payments/paystack/orders.service";
import BankSubaccountCard from "./bank-subaccount-card";

interface VendorPaymentsHubProps {
  initialSubaccount: VendorPaystackSubaccountDTO | null;
  initialSettlements: VendorSettlementSummaryDTO;
  storeName: string;
}

type SettlementFilterKey =
  | "ALL"
  | "SETTLED"
  | "PENDING"
  | "DISPUTED"
  | "REFUNDED";

function formatNgn(amount: string | number): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "₦0.00";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(numeric);
}

function formatLagosDateShort(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function formatChannel(channel: string | null): string {
  if (!channel) return "Online";
  const normalized = channel.trim().toLowerCase();
  if (!normalized) return "Online";
  if (normalized === "bank_transfer") return "Bank Transfer";
  if (normalized === "ussd") return "USSD";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function getSettlementStatusBadge(status: OrderPaymentAttemptStatusValue): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "SUCCEEDED":
      return {
        label: "Settled · T+1",
        classes: "bg-[#d9ece2] text-[#0f4d32] border border-[#b5d6c5]",
      };
    case "REFUNDED":
      return {
        label: "Refunded",
        classes: "bg-[#e5e8eb] text-[#1f1d1b] border border-[#d0d5da]",
      };
    case "REFUND_PENDING":
      return {
        label: "Refund Pending",
        classes: "bg-[#f5e7c8] text-[#6b4208] border border-[#e3ca93]",
      };
    case "DISPUTED":
      return {
        label: "Disputed",
        classes: "bg-[#f7dada] text-[#8a1f17] border border-[#e8b4b0]",
      };
    case "FAILED":
    case "ABANDONED":
      return {
        label: status === "FAILED" ? "Failed" : "Abandoned",
        classes: "bg-[#eaedef] text-[#4b4745] border border-[#d5d9dd]",
      };
    default:
      return {
        label: "Pending",
        classes: "bg-[#f5e7c8] text-[#6b4208] border border-[#e3ca93]",
      };
  }
}

export default function VendorPaymentsHub({
  initialSubaccount,
  initialSettlements,
  storeName,
}: VendorPaymentsHubProps) {
  const { showToast } = useToast();
  const [subaccount, setSubaccount] =
    useState<VendorPaystackSubaccountDTO | null>(initialSubaccount);
  const [settlements, setSettlements] =
    useState<VendorSettlementSummaryDTO>(initialSettlements);
  const [isEditingBank, setIsEditingBank] = useState(!initialSubaccount);
  const [refreshing, setRefreshing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<SettlementFilterKey>("ALL");
  const [orderSearch, setOrderSearch] = useState("");

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await getVendorSettlementsDashboardAction();
      if (!res.success) {
        showToast("Refresh failed", res.error, "error");
        return;
      }
      setSubaccount(res.subaccount);
      setSettlements(res.settlements);
      if (!res.subaccount) {
        setIsEditingBank(true);
      }
    } catch (err) {
      showToast(
        "Refresh failed",
        err instanceof Error ? err.message : "Could not refresh settlements.",
        "error",
      );
    } finally {
      setRefreshing(false);
    }
  };

  const grossNum = Number(settlements.totalOnlineSalesAmount) || 0;
  const netNum = Number(settlements.estimatedNetSettledAmount) || 0;
  const feesNum = Math.max(0, grossNum - netNum);
  const keptPct =
    grossNum > 0
      ? Math.min(100, Math.max(0, Number(((netNum / grossNum) * 100).toFixed(1))))
      : 0;

  const filterCounts = useMemo(() => {
    let settled = 0;
    let pending = 0;
    let disputed = 0;
    let refunded = 0;
    for (const row of settlements.recentSettlements) {
      if (row.status === "SUCCEEDED") settled++;
      else if (row.status === "DISPUTED") disputed++;
      else if (row.status === "REFUNDED" || row.status === "REFUND_PENDING") {
        refunded++;
      } else if (row.status === "PENDING") {
        pending++;
      }
    }
    return {
      ALL: settlements.recentSettlements.length,
      SETTLED: settled,
      PENDING: pending,
      DISPUTED: disputed,
      REFUNDED: refunded,
    };
  }, [settlements.recentSettlements]);

  const filteredSettlements = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return settlements.recentSettlements.filter((row) => {
      if (statusFilter === "SETTLED" && row.status !== "SUCCEEDED") {
        return false;
      }
      if (statusFilter === "PENDING" && row.status !== "PENDING") {
        return false;
      }
      if (statusFilter === "DISPUTED" && row.status !== "DISPUTED") {
        return false;
      }
      if (
        statusFilter === "REFUNDED" &&
        row.status !== "REFUNDED" &&
        row.status !== "REFUND_PENDING"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.orderReference.toLowerCase().includes(q) ||
        row.paymentReference.toLowerCase().includes(q) ||
        (row.channel ?? "").toLowerCase().includes(q)
      );
    });
  }, [settlements.recentSettlements, statusFilter, orderSearch]);

  const showConnectedSplit = Boolean(subaccount && !isEditingBank);

  const earningsHeroCard = (
    <section
      aria-label="Online sales and settlement summary"
      className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 flex flex-col justify-between gap-4 h-full min-w-0"
    >
      <div className="space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#6e6a68]">
            Estimated Net Settled
          </span>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#d9ece2] text-[#0f4d32] border border-[#b5d6c5]">
            T+1 Direct Split
          </span>
        </div>

        <div className="min-w-0">
          <p className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.04em] leading-[1.1] text-[#0f0e0d] tabular-nums truncate">
            {formatNgn(settlements.estimatedNetSettledAmount)}
          </p>
          <p className="mt-1 text-[12px] text-[#6e6a68] tabular-nums">
            Across {settlements.paidOrdersCount}{" "}
            {settlements.paidOrdersCount === 1 ? "paid order" : "paid orders"} ·
            settled straight to your bank
          </p>
        </div>

        {/* Net-to-Gross Retention Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
            <span className="text-[#6e6a68]">Merchant take-home share</span>
            <span className="font-semibold text-[#116341]">
              {grossNum > 0 ? `${keptPct}% kept` : "No paid orders yet"}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#eceff1] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#16794f] transition-[width] duration-300"
              style={{ width: `${keptPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3-Column Inset Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 min-w-0">
        <div className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3 min-w-0">
          <p className="text-[11px] text-[#6e6a68] truncate">Gross Online Sales</p>
          <p className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-[#0f0e0d] tabular-nums truncate">
            {formatNgn(settlements.totalOnlineSalesAmount)}
          </p>
        </div>

        <div className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3 min-w-0">
          <p className="text-[11px] text-[#6e6a68] truncate">
            Gateway &amp; Fees
          </p>
          <p className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-[#332f2d] tabular-nums truncate">
            {formatNgn(feesNum)}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3 min-w-0">
          <p className="text-[11px] text-[#6e6a68] truncate">
            Pending / Disputed
          </p>
          <p
            className={`mt-1 text-[15px] font-semibold tracking-[-0.02em] tabular-nums truncate ${
              settlements.disputedCount > 0
                ? "text-[#b42318]"
                : "text-[#0f0e0d]"
            }`}
          >
            {settlements.pendingOrDisputedCount}{" "}
            <span className="text-[12px] font-normal text-[#6e6a68]">
              ({formatNgn(settlements.pendingOrDisputedAmount)})
            </span>
          </p>
        </div>
      </div>
    </section>
  );

  const trustCompanionCard = (
    <section
      aria-label="How T+1 settlements work"
      className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 flex flex-col justify-between gap-4 h-full min-w-0"
    >
      <div className="space-y-3.5 min-w-0">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#6e6a68]">
            How Paystack Payouts Work
          </span>
          <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em] text-[#0f0e0d]">
            Direct Next-Day Bank Settlement
          </h2>
        </div>

        <ul className="space-y-3 text-[12.5px] leading-[1.45] text-[#332f2d]">
          <li className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-[10px] bg-[#d9ece2] border border-[#b5d6c5] flex items-center justify-center shrink-0 mt-0.5 text-[#0f4d32]">
              <ShieldCheckIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="font-medium text-[#0f0e0d]">
                Instant NUBAN verification
              </p>
              <p className="text-[11.5px] text-[#6e6a68]">
                Paystack confirms your account holder name before saving.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-[10px] bg-[#eceff1] border border-[#d9dee2] flex items-center justify-center shrink-0 mt-0.5 text-[#1f1d1b]">
              <ClockIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="font-medium text-[#0f0e0d]">
                Automatic T+1 payouts
              </p>
              <p className="text-[11.5px] text-[#6e6a68]">
                Card &amp; transfer earnings settle to your bank every working
                day without manual withdrawal requests.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-[10px] bg-[#eceff1] border border-[#d9dee2] flex items-center justify-center shrink-0 mt-0.5 text-[#1f1d1b]">
              <BanknoteIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="font-medium text-[#0f0e0d]">
                Transparent per-order ledger
              </p>
              <p className="text-[11.5px] text-[#6e6a68]">
                Track gross total, Paystack fees, and exact net bank share for
                every order below.
              </p>
            </div>
          </li>
        </ul>
      </div>

      {/* Compact Totals Strip while editing/setting up */}
      <div className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3 grid grid-cols-2 gap-2.5 text-[12px] tabular-nums">
        <div className="min-w-0">
          <span className="block text-[11px] text-[#6e6a68]">
            Gross Online Sales
          </span>
          <span className="font-semibold text-[#0f0e0d] truncate block">
            {formatNgn(settlements.totalOnlineSalesAmount)}
          </span>
        </div>
        <div className="min-w-0 text-right">
          <span className="block text-[11px] text-[#6e6a68]">Est. Net</span>
          <span className="font-semibold text-[#116341] truncate block">
            {formatNgn(settlements.estimatedNetSettledAmount)}
          </span>
        </div>
      </div>
    </section>
  );

  return (
    <div className="max-w-[1200px] mx-auto bg-[#f2f4f5] px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-4 md:space-y-5 min-w-0">
      <DashboardPageHeader
        title="Bank & Payouts"
        subtitle="Connect your Nigerian bank for automatic T+1 Paystack settlements."
        stackActionsOnMobile
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/order"
              className="min-h-[40px] px-3.5 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[12px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              <span>Orders</span>
              <ArrowUpRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="min-h-[40px] px-3.5 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
            >
              {refreshing ? (
                <Loader2Icon
                  className="w-3.5 h-3.5 animate-spin shrink-0"
                  strokeWidth={1.75}
                />
              ) : (
                <RefreshCwIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
              )}
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        }
      />

      {/* Primary Asymmetric Workspace: Earnings Hero + Settlement Bank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch min-w-0">
        {showConnectedSplit ? (
          <>
            <div className="lg:col-span-7 min-w-0">{earningsHeroCard}</div>
            <div className="lg:col-span-5 min-w-0">
              <BankSubaccountCard
                subaccount={subaccount}
                storeName={storeName}
                isEditing={isEditingBank}
                onEditingChange={setIsEditingBank}
                onSubaccountChange={(next) => {
                  setSubaccount(next);
                  setIsEditingBank(false);
                }}
              />
            </div>
          </>
        ) : (
          <>
            <div className="lg:col-span-7 min-w-0">
              <BankSubaccountCard
                subaccount={subaccount}
                storeName={storeName}
                isEditing={isEditingBank}
                onEditingChange={setIsEditingBank}
                onSubaccountChange={(next) => {
                  setSubaccount(next);
                  setIsEditingBank(false);
                }}
              />
            </div>
            <div className="lg:col-span-5 min-w-0">{trustCompanionCard}</div>
          </>
        )}
      </div>

      {/* Bottom Band: Online Order Settlements Ledger */}
      <section className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#0f0e0d] truncate">
              Online Order Settlements
            </h2>
            <p className="text-[12px] text-[#6e6a68] mt-0.5 tabular-nums">
              Showing {filteredSettlements.length} of{" "}
              {settlements.recentSettlements.length} Paystack order payments
            </p>
          </div>

          {settlements.recentSettlements.length > 0 && (
            <div className="relative w-full sm:w-64 shrink-0">
              <SearchIcon
                className="w-4 h-4 text-[#6e6a68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order ref..."
                aria-label="Search settlement order reference"
                className="w-full h-10 min-h-[40px] pl-9 pr-8 rounded-full bg-[#f8f9fa] border border-[#ebebeb] text-[16px] sm:text-[13px] text-[#0f0e0d] placeholder:text-[#787574] focus:outline-none focus:bg-[#ffffff] focus:border-[#BC5633]"
              />
              {orderSearch && (
                <button
                  type="button"
                  onClick={() => setOrderSearch("")}
                  aria-label="Clear search"
                  className="w-7 h-7 rounded-full bg-[#eceff1] hover:bg-[#e2e5e8] flex items-center justify-center text-[#332f2d] hover:text-[#0f0e0d] absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors duration-150 cursor-pointer"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Status Filter Pills */}
        {settlements.recentSettlements.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter settlements by status"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1"
          >
            {(
              [
                { key: "ALL", label: "All" },
                { key: "SETTLED", label: "Settled" },
                { key: "PENDING", label: "Pending" },
                { key: "DISPUTED", label: "Disputed" },
                { key: "REFUNDED", label: "Refunded" },
              ] as const
            ).map((pill) => {
              const selected = statusFilter === pill.key;
              const count = filterCounts[pill.key];
              return (
                <button
                  key={pill.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setStatusFilter(pill.key)}
                  className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                    selected
                      ? "bg-[#0f0e0d] text-[#ffffff]"
                      : "bg-[#f8f9fa] hover:bg-[#f2f4f5] border border-[#ebebeb] text-[#332f2d]"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      selected ? "text-[#cccccc]" : "text-[#6e6a68]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {settlements.recentSettlements.length === 0 ? (
          <div className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-7 text-center space-y-2.5">
            <BanknoteIcon
              className="w-7 h-7 text-[#6e6a68] mx-auto"
              strokeWidth={1.75}
            />
            <p className="text-[14px] font-semibold text-[#0f0e0d]">
              No online order payments yet
            </p>
            <p className="text-[12.5px] text-[#6e6a68] max-w-sm mx-auto">
              {subaccount
                ? "Once shoppers pay online with Paystack, each order's gross amount, fees, and T+1 net bank share will appear here."
                : "Connect your Nigerian payout bank above to unlock Card & Bank Transfer checkout for your shoppers."}
            </p>
          </div>
        ) : filteredSettlements.length === 0 ? (
          <div className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-6 text-center space-y-3">
            <p className="text-[13.5px] font-medium text-[#0f0e0d]">
              No settlements match your current filter
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("ALL");
                setOrderSearch("");
              }}
              className="min-h-[40px] px-4 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[12.5px] font-medium text-[#0f0e0d] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {filteredSettlements.map((row: VendorSettlementRowDTO) => {
                const badge = getSettlementStatusBadge(row.status);
                return (
                  <Link
                    key={row.id}
                    href={`/dashboard/order/${row.orderId}`}
                    className="block rounded-[14px] bg-[#f8f9fa] hover:bg-[#f2f4f5] border border-[#ebebeb] p-3.5 space-y-3 min-w-0 active:scale-[0.98] transition-[background-color,transform] duration-150"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-[14px] font-semibold text-[#0f0e0d] tabular-nums">
                          <span className="truncate">#{row.orderReference}</span>
                          <ArrowUpRightIcon
                            className="w-3.5 h-3.5 text-[#6e6a68] shrink-0"
                            strokeWidth={1.75}
                          />
                        </div>
                        <p className="text-[11.5px] text-[#6e6a68] tabular-nums mt-0.5">
                          {formatLagosDateShort(row.paidAt || row.createdAt)} ·{" "}
                          {formatChannel(row.channel)}
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#ebebeb] text-[12px]">
                      <div className="min-w-0">
                        <span className="block text-[11px] text-[#6e6a68]">
                          Gross
                        </span>
                        <span className="font-medium text-[#0f0e0d] tabular-nums truncate block">
                          {formatNgn(row.grossAmount)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[11px] text-[#6e6a68]">
                          Fees
                        </span>
                        <span className="font-medium text-[#332f2d] tabular-nums truncate block">
                          -{formatNgn(row.totalFeeAmount)}
                        </span>
                      </div>
                      <div className="min-w-0 text-right">
                        <span className="block text-[11px] text-[#6e6a68]">
                          Your Net
                        </span>
                        <span className="font-semibold text-[#116341] tabular-nums truncate block">
                          {formatNgn(row.vendorNetAmount)}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto rounded-[14px] border border-[#ebebeb] bg-[#ffffff]">
              <table className="w-full text-left text-[13px] border-collapse bg-[#ffffff]">
                <thead>
                  <tr className="bg-[#f8f9fa] border-b border-[#ebebeb] text-[11.5px] text-[#6e6a68]">
                    <th className="py-2.5 px-3 font-medium">Order Ref</th>
                    <th className="py-2.5 px-3 font-medium">Date</th>
                    <th className="py-2.5 px-3 font-medium">Method</th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      Gross
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">Fees</th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      Your Net
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebebeb]">
                  {filteredSettlements.map((row: VendorSettlementRowDTO) => {
                    const badge = getSettlementStatusBadge(row.status);
                    return (
                      <tr
                        key={row.id}
                        className="bg-[#ffffff] hover:bg-[#f8f9fa] transition-colors duration-150"
                      >
                        <td className="py-3.5 px-3 font-semibold text-[#0f0e0d] tabular-nums">
                          <Link
                            href={`/dashboard/order/${row.orderId}`}
                            className="inline-flex items-center gap-1 hover:text-[#BC5633]"
                          >
                            <span>#{row.orderReference}</span>
                            <ArrowUpRightIcon
                              className="w-3.5 h-3.5 text-[#6e6a68]"
                              strokeWidth={1.75}
                            />
                          </Link>
                        </td>
                        <td className="py-3.5 px-3 text-[12px] text-[#6e6a68] tabular-nums whitespace-nowrap">
                          {formatLagosDateShort(row.paidAt || row.createdAt)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#f8f9fa] border border-[#ebebeb] text-[11.5px] text-[#332f2d]">
                            {formatChannel(row.channel)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#0f0e0d] tabular-nums whitespace-nowrap">
                          {formatNgn(row.grossAmount)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#6e6a68] tabular-nums whitespace-nowrap">
                          -{formatNgn(row.totalFeeAmount)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-semibold text-[#116341] tabular-nums whitespace-nowrap">
                          {formatNgn(row.vendorNetAmount)}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
