"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  ClockIcon,
  LandmarkIcon,
  PlusIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
} from "@/src/components/icons";
import PageLoader from "@/src/components/page-loader";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { useToast } from "@/src/context/toast-context";
import {
  getPayoutsDashboardAction,
  startBachsOnboardingAction,
  syncBachsAccountStatusAction,
  type PayoutsDashboardData,
} from "@/src/actions/payment.actions";
import AddBankDestinationModal from "./add-bank-destination-modal";
import WithdrawModal from "./withdraw-modal";

function formatNgn(amount: string | number): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "₦0.00";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(numeric);
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function capabilityBadge(status: string | undefined) {
  const normalized = (status || "pending").toLowerCase();
  if (normalized === "active") {
    return {
      label: "Active",
      classes:
        "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
    };
  }
  if (normalized === "restricted") {
    return {
      label: "Restricted",
      classes:
        "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
    };
  }
  return {
    label: "Pending",
    classes:
      "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent",
  };
}

function payoutStatusBadge(status: string) {
  const s = status.toLowerCase();
  if (s === "paid") {
    return {
      label: "Paid",
      classes:
        "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
    };
  }
  if (s === "failed" || s === "cancelled") {
    return {
      label: s === "cancelled" ? "Cancelled" : "Failed",
      classes:
        "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
    };
  }
  return {
    label: s === "processing" ? "Processing" : "Pending",
    classes:
      "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent",
  };
}

const CAPABILITY_LABELS: Array<{ key: string; label: string }> = [
  { key: "bank_transfer", label: "Bank transfer" },
  { key: "card_collection", label: "Card collection" },
  { key: "mobile_money", label: "Mobile money" },
  { key: "payouts", label: "Bank payouts" },
];

export default function PayoutsEarningsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [data, setData] = useState<PayoutsDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [addBankOpen, setAddBankOpen] = useState(false);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError(null);
    try {
      const res = await getPayoutsDashboardAction();
      if (!res.success) {
        setError(res.error);
        return;
      }
      setData(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load payouts & earnings.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const onboardingParam = searchParams.get("onboarding");

    (async () => {
      if (onboardingParam === "return") {
        try {
          const syncRes = await syncBachsAccountStatusAction();
          if (!cancelled && syncRes.success) {
            showToast(
              "Verification synced",
              `Bachs account status: ${syncRes.onboardingStatus}`,
              "success",
            );
          }
        } catch {
          // Proceed to fetch dashboard state regardless of sync outcome.
        }
        if (cancelled) return;
        router.replace("/dashboard/payment");
      }

      try {
        const res = await getPayoutsDashboardAction();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error);
        } else {
          setError(null);
          setData(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load payouts & earnings.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams, router, showToast]);

  const handleLaunchOnboarding = async () => {
    setOnboardingBusy(true);
    try {
      const res = await startBachsOnboardingAction();
      if (!res.success) {
        showToast("Unable to start payouts setup", res.error, "error");
        return;
      }
      window.location.assign(res.onboardingUrl);
    } catch (err) {
      showToast(
        "Unable to start payouts setup",
        err instanceof Error ? err.message : "Please try again.",
        "error",
      );
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleSyncStatus = async () => {
    setRefreshing(true);
    try {
      const res = await syncBachsAccountStatusAction();
      if (!res.success) {
        showToast("Sync failed", res.error, "error");
      } else {
        showToast(
          "Status updated",
          `Account is ${res.onboardingStatus}`,
          "success",
        );
      }
      await loadDashboard(true);
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <PageLoader message="Loading payouts & earnings..." />;
  }

  if (error || !data) {
    return (
      <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7">
        <div className="dash-card shadow-none p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="dash-section-title">Could not load payouts</h1>
              <p className="dash-body-sm mt-1">
                {error ||
                  "Something went wrong while fetching your Bachs account."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadDashboard(false)}
            className="dash-btn-secondary shadow-none h-9 px-4 shrink-0"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const isNotStarted =
    !data.bachsAccountId || data.onboardingStatus === "not_started";
  const isActive =
    Boolean(data.bachsAccountId) &&
    (data.onboardingStatus === "active" ||
      data.chargesEnabled ||
      data.payoutsEnabled);

  const usableDestinations = data.destinations.filter(
    (d) => d.is_usable !== false && d.status !== "rejected",
  );
  const canWithdraw =
    isActive &&
    data.payoutsEnabled &&
    Number(data.balance.available) > 0 &&
    usableDestinations.length > 0;

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 md:space-y-5">
      <DashboardPageHeader
        title="Payouts & Earnings"
        subtitle="Direct-to-account NGN checkout settlements and bank withdrawals powered by Bachs."
        stackActionsOnMobile={false}
        actions={
          data.bachsAccountId ? (
            <button
              type="button"
              onClick={handleSyncStatus}
              disabled={refreshing}
              className="dash-btn-secondary shadow-none h-9 px-3.5 text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCwIcon
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Syncing..." : "Refresh"}</span>
            </button>
          ) : null
        }
      />

      {!data.configured && (
        <div className="dash-card shadow-none p-4 border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)] flex items-start gap-3">
          <AlertCircleIcon className="w-5 h-5 text-[var(--dash-brand)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="dash-item-title">Bachs API key required</p>
            <p className="dash-body-sm mt-0.5">
              Set <code className="text-[12px]">BACHS_SECRET_KEY</code> and{" "}
              <code className="text-[12px]">BACHS_WEBHOOK_SECRET</code> in your
              environment to onboard stores and fetch live balances from Bachs.
            </p>
          </div>
        </div>
      )}

      {data.liveSyncError && data.configured && (
        <div className="dash-card shadow-none p-3.5 bg-[var(--dash-warning-soft)] flex items-center justify-between gap-3">
          <p className="dash-body-sm text-[var(--dash-warning)]">
            Live Bachs sync notice: {data.liveSyncError}
          </p>
          <button
            type="button"
            onClick={() => loadDashboard(true)}
            className="text-[12.5px] font-medium text-[var(--dash-ink)] underline underline-offset-2 shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {!isActive ? (
        /* ── Onboarding / Verification Required View ── */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-8 dash-card shadow-none p-5 sm:p-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="text-[var(--dash-brand)] flex items-center justify-center shrink-0">
                <ShieldCheckIcon className="w-14 h-14" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="dash-section-title">
                    {isNotStarted
                      ? "Set up direct payouts with Bachs"
                      : data.onboardingStatus === "restricted"
                        ? "Verification attention required"
                        : "Complete your Bachs verification"}
                  </h2>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-medium border shrink-0 ${
                      data.onboardingStatus === "restricted"
                        ? "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]"
                        : data.onboardingStatus === "pending"
                          ? "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]"
                    }`}
                  >
                    {isNotStarted
                      ? "Not started"
                      : data.onboardingStatus === "restricted"
                        ? "Restricted"
                        : "Pending verification"}
                  </span>
                </div>
                <p className="dash-body-sm mt-1.5 max-w-xl">
                  {isNotStarted
                    ? "Accept cards, bank transfers, and mobile money directly into your own NGN Bachs account and withdraw to any Nigerian bank anytime."
                    : "Finish identity verification and link your Nigerian bank account in Bachs to activate online checkout and payouts."}
                </p>
              </div>
            </div>

            {data.bachsAccountId && (
              <div className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 space-y-2.5 sm:ml-[70px]">
                <p className="dash-overline">Account capabilities</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CAPABILITY_LABELS.map((cap) => {
                    const badge = capabilityBadge(data.capabilities[cap.key]);
                    return (
                      <div
                        key={cap.key}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border)]"
                      >
                        <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                          {cap.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11.5px] font-medium border ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1 sm:pl-[70px]">
              <button
                type="button"
                onClick={handleLaunchOnboarding}
                disabled={onboardingBusy || !data.configured}
                className="dash-btn-primary shadow-none h-10 px-5 w-full sm:w-auto inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span>
                  {onboardingBusy
                    ? "Opening Bachs..."
                    : isNotStarted
                      ? "Set up Payouts"
                      : "Continue Verification"}
                </span>
              </button>

              {data.bachsAccountId && (
                <button
                  type="button"
                  onClick={handleSyncStatus}
                  disabled={refreshing}
                  className="dash-btn-secondary shadow-none h-10 px-4 w-full sm:w-auto inline-flex items-center justify-center gap-1.5"
                >
                  <ClockIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                  <span>Check verification status</span>
                </button>
              )}
            </div>
          </section>

          <aside className="lg:col-span-4 dash-card shadow-none p-5 space-y-3">
            <p className="dash-overline">Sales summary</p>
            <div>
              <p className="dash-metric tabular-nums">
                {formatNgn(data.salesRevenue.totalPaidRevenue)}
              </p>
              <p className="dash-caption mt-1 tabular-nums">
                Across {data.salesRevenue.paidOrderCount} paid{" "}
                {data.salesRevenue.paidOrderCount === 1 ? "order" : "orders"}
              </p>
            </div>
            <p className="dash-body-sm pt-3 border-t border-[var(--dash-border)]">
              SellExplore never holds seller funds. Payments settle directly
              into your Bachs NGN balance.
            </p>
          </aside>
        </div>
      ) : (
        /* ── Active Bachs Connect View ── */
        <>
          {/* Hero Balance Strip */}
          <section className="dash-card shadow-none p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="dash-overline">
                  Available Bachs NGN balance
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-medium bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                  <CheckCircle2Icon className="w-3 h-3" />
                  <span>Active</span>
                </span>
              </div>
              <p className="dash-metric tabular-nums">
                {formatNgn(data.balance.available)}
              </p>
              <p className="dash-body-sm tabular-nums">
                Pending settlement:{" "}
                <span className="font-medium text-[var(--dash-ink)]">
                  {formatNgn(data.balance.pending)}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {usableDestinations.length === 0 && (
                <button
                  type="button"
                  onClick={() => setAddBankOpen(true)}
                  className="dash-btn-secondary shadow-none h-10 px-4 inline-flex items-center gap-1.5"
                >
                  <PlusIcon className="w-4 h-4" />
                  <span>Link bank account</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setWithdrawOpen(true)}
                disabled={!canWithdraw}
                className="dash-btn-primary shadow-none h-10 px-5 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <ArrowUpRightIcon className="w-4 h-4" />
                <span>Withdraw to Bank</span>
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Recent Payout History */}
            <section className="lg:col-span-7 dash-card shadow-none overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
                <div>
                  <h2 className="dash-section-title">Recent payouts</h2>
                  <p className="dash-caption mt-0.5">
                    Withdrawals from your Bachs NGN balance
                  </p>
                </div>
                <span className="dash-caption tabular-nums">
                  {data.payouts.length}{" "}
                  {data.payouts.length === 1 ? "payout" : "payouts"}
                </span>
              </div>

              {data.payouts.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] flex items-center justify-center mx-auto">
                    <BanknoteIcon className="w-5 h-5" />
                  </div>
                  <p className="dash-item-title">No payouts yet</p>
                  <p className="dash-body-sm max-w-xs mx-auto">
                    When you withdraw settled NGN funds to your bank account,
                    payout updates appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--dash-border)]">
                  {data.payouts.map((payout) => {
                    const badge = payoutStatusBadge(payout.status);
                    return (
                      <div
                        key={payout.bachsPayoutId}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--dash-surface-subtle)] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="dash-item-title tabular-nums">
                            {formatNgn(payout.amount)}
                          </p>
                          <p className="dash-caption mt-0.5 truncate">
                            {payout.destinationLabel || "Linked Nigerian bank"}{" "}
                            ·{" "}
                            <span className="tabular-nums">
                              {formatDateShort(payout.createdAt)}
                            </span>
                          </p>
                          {payout.failureReason && (
                            <p className="text-[12px] text-[var(--dash-danger)] mt-0.5">
                              {payout.failureReason}
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border shrink-0 ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Revenue, Linked Bank Accounts & Capabilities */}
            <aside className="lg:col-span-5 space-y-5">
              <section className="dash-card shadow-none p-5 space-y-1.5">
                <p className="dash-overline">Total sales revenue</p>
                <p className="dash-metric tabular-nums">
                  {formatNgn(data.salesRevenue.totalPaidRevenue)}
                </p>
                <p className="dash-caption tabular-nums">
                  From {data.salesRevenue.paidOrderCount} paid{" "}
                  {data.salesRevenue.paidOrderCount === 1 ? "order" : "orders"}
                </p>
              </section>

              <section className="dash-card shadow-none overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <LandmarkIcon className="w-4 h-4 text-[var(--dash-ink-secondary)]" />
                    <h2 className="dash-section-title">Payout bank accounts</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddBankOpen(true)}
                    className="dash-btn-secondary shadow-none h-8 px-3 text-[12px] inline-flex items-center gap-1"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />
                    <span>Add bank</span>
                  </button>
                </div>

                {data.destinations.length === 0 ? (
                  <div className="p-5 space-y-3">
                    <p className="dash-body-sm">
                      No Nigerian bank account linked yet. Add one to withdraw
                      funds directly from Bachs.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAddBankOpen(true)}
                      className="dash-btn-secondary shadow-none h-9 px-4 w-full"
                    >
                      Add Nigerian bank account
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--dash-border)]">
                    {data.destinations.map((dest) => (
                      <div
                        key={dest.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="dash-item-title truncate">
                            {dest.bank_name || dest.name || "Bank account"}
                          </p>
                          <p className="dash-caption mt-0.5 tabular-nums truncate">
                            {dest.account_number
                              ? `•••• ${dest.account_number.slice(-4)}`
                              : dest.currency}{" "}
                            {dest.account_name ? `· ${dest.account_name}` : ""}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11.5px] font-medium border shrink-0 ${
                            dest.is_usable !== false
                              ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                              : "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent"
                          }`}
                        >
                          {dest.is_usable !== false ? "Verified" : "Pending"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="px-5 py-3 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] flex items-center justify-between gap-3">
                  <span className="dash-caption truncate">
                    ID: {data.bachsAccountId}
                  </span>
                  <button
                    type="button"
                    onClick={handleLaunchOnboarding}
                    disabled={onboardingBusy}
                    className="text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] shrink-0"
                  >
                    {onboardingBusy ? "Opening..." : "Manage in Bachs"}
                  </button>
                </div>
              </section>

              <section className="dash-card shadow-none p-5 space-y-3">
                <p className="dash-overline">Bachs capabilities</p>
                <div className="grid grid-cols-2 gap-2">
                  {CAPABILITY_LABELS.map((cap) => {
                    const badge = capabilityBadge(data.capabilities[cap.key]);
                    return (
                      <div
                        key={cap.key}
                        className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                          {cap.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </aside>
          </div>
        </>
      )}

      <WithdrawModal
        isOpen={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        availableBalance={data.balance.available}
        destinations={data.destinations}
        onSuccess={() => {
          setWithdrawOpen(false);
          showToast(
            "Withdrawal initiated",
            "Bachs is processing your NGN bank payout.",
            "success",
          );
          void loadDashboard(true);
        }}
      />

      <AddBankDestinationModal
        isOpen={addBankOpen}
        onClose={() => setAddBankOpen(false)}
        onAdded={() => {
          setAddBankOpen(false);
          showToast(
            "Bank account linked",
            "Your Nigerian payout account is ready.",
            "success",
          );
          void loadDashboard(true);
        }}
      />
    </div>
  );
}
