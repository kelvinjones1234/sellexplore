"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeftIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ClockIcon,
  CreditCardIcon,
  Loader2Icon,
  RefreshCwIcon,
  SearchIcon,
  XCircleIcon,
} from "@/src/components/icons";
import {
  getTransactionsAction,
  getWalletStatusAction,
} from "@/src/actions/wallet.actions";
import type { WalletTransaction } from "@/src/actions/wallet.actions";

const STATUS_META: Record<
  string,
  { label: string; badge: string; icon: React.ReactNode }
> = {
  completed: {
    label: "Completed",
    badge: "bg-[var(--color-success)/10] text-[var(--color-success)]",
    icon: <CheckCircle2Icon className="w-3.5 h-3.5" />,
  },
  pending: {
    label: "Pending",
    badge: "bg-[var(--color-warning)/10] text-[var(--color-warning)]",
    icon: <ClockIcon className="w-3.5 h-3.5" />,
  },
  failed: {
    label: "Failed",
    badge: "bg-[var(--color-danger)/10] text-[var(--color-danger)]",
    icon: <XCircleIcon className="w-3.5 h-3.5" />,
  },
};

const TYPE_FILTERS = [
  { id: "all", label: "All" },
  { id: "received", label: "Received" },
  { id: "withdrawal", label: "Withdrawals" },
] as const;

const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "completed", label: "Completed" },
  { id: "pending", label: "Pending" },
  { id: "failed", label: "Failed" },
] as const;

function formatAmount(amount: number) {
  return `₦${amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
}

function formatDateTime(timestamp: string) {
  return new Date(timestamp).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const TransactionsPage: React.FC = () => {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, txnsRes] = await Promise.all([
        getWalletStatusAction(),
        getTransactionsAction({}),
      ]);
      if (statusRes.success) setBalance(statusRes.wallet.balance);
      if (txnsRes.success) setTransactions(txnsRes.transactions);
      if (!statusRes.success && !txnsRes.success) {
        setError("Failed to load transactions.");
      }
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : null) ||
          "Failed to load transactions.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filtered = useMemo(
    () =>
      transactions.filter((txn) => {
        if (typeFilter !== "all" && txn.type !== typeFilter) return false;
        if (statusFilter !== "all" && txn.status !== statusFilter)
          return false;
        return true;
      }),
    [transactions, typeFilter, statusFilter],
  );

  useEffect(() => {
    setPage(1);
  }, [typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const startItem = filtered.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, filtered.length);
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const stats = useMemo(() => {
    let received = 0;
    let withdrawn = 0;
    let pending = 0;
    for (const txn of transactions) {
      if (txn.status === "pending") {
        pending += txn.amount;
        continue;
      }
      if (txn.type === "withdrawal") withdrawn += txn.amount;
      else received += txn.amount;
    }
    return { received, withdrawn, pending };
  }, [transactions]);

  const typeCounts = useMemo(
    () => ({
      all: transactions.length,
      received: transactions.filter((t) => t.type === "received").length,
      withdrawal: transactions.filter((t) => t.type === "withdrawal").length,
    }),
    [transactions],
  );

  const statusCounts = useMemo(
    () => ({
      all: transactions.length,
      completed: transactions.filter((t) => t.status === "completed").length,
      pending: transactions.filter((t) => t.status === "pending").length,
      failed: transactions.filter((t) => t.status === "failed").length,
    }),
    [transactions],
  );

  const statCards = [
    {
      icon: BanknoteIcon,
      label: "Available Balance",
      value: formatAmount(balance),
      iconColor: "text-[var(--color-success)]",
      bg: "bg-[var(--color-success)/10]",
    },
    {
      icon: ArrowDownLeftIcon,
      label: "Total Received",
      value: formatAmount(stats.received),
      iconColor: "text-[var(--color-success)]",
      bg: "bg-[var(--color-success)/10]",
    },
    {
      icon: ArrowUpRightIcon,
      label: "Total Withdrawn",
      value: formatAmount(stats.withdrawn),
      iconColor: "text-[var(--color-danger)]",
      bg: "bg-[var(--color-danger)/10]",
    },
    {
      icon: ClockIcon,
      label: "Pending",
      value: formatAmount(stats.pending),
      iconColor: "text-[var(--color-warning)]",
      bg: "bg-[var(--color-warning)/10]",
    },
  ];

  const getTypeIcon = (type: string) => {
    if (type === "withdrawal")
      return <ArrowUpRightIcon className="w-4 h-4 text-[var(--color-danger)]" />;
    return <ArrowDownLeftIcon className="w-4 h-4 text-[var(--color-success)]" />;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-primary)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2Icon className="w-8 h-8 animate-spin text-[var(--color-brand-primary)]" />
          <span className="text-[var(--color-text-secondary)] font-medium">
            Loading transactions...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)]">
      {/* Breadcrumb */}
      <div className="sticky top-0 z-50">
        <header className="bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
              <Link
                href="/dashboard"
                className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
              >
                Dashboard
              </Link>
              <span>›</span>
              <Link
                href="/dashboard/payment"
                className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
              >
                Payment
              </Link>
              <span>›</span>
              <Link
                href="/dashboard/payment/wallet"
                className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
              >
                Wallet
              </Link>
              <span>›</span>
              <span>Transactions</span>
            </div>
            <Link
              href="/dashboard/payment/wallet"
              className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Back to Wallet</span>
            </Link>
          </div>
        </header>
      </div>

      {/* Page header */}
      <div className="w-full border-b border-[var(--color-border-default)] bg-[var(--color-bg-primary)]">
        <div className="w-full px-2 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold text-[var(--color-text-primary)]">
                Transactions
              </h1>
              <p className="text-[12px] text-[var(--color-text-muted)] mt-0.5">
                Full history of money received into and withdrawn from your
                wallet.
              </p>
            </div>
            <button
              onClick={fetchAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-[12px] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] transition-colors self-start sm:self-auto"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="px-2 pt-12 pb-24 space-y-6">
        {error ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-12 h-12 rounded-full bg-[var(--color-danger)/10] flex items-center justify-center">
              <XCircleIcon className="w-5 h-5 text-[var(--color-danger)]" />
            </div>
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              Couldn't load your transactions
            </p>
            <p className="text-[12px] text-[var(--color-text-muted)] max-w-xs">
              {error}
            </p>
            <button
              onClick={fetchAll}
              className="mt-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-[12px] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
              Try again
            </button>
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {statCards.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={index}
                    className="p-4 bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl shadow-xs flex flex-col justify-between"
                  >
                    <div className="flex justify-between items-center mb-3">
                      <div className="text-[11px] font-medium text-[var(--color-text-muted)] uppercase tracking-wider">
                        {stat.label}
                      </div>
                      <div
                        className={`w-7 h-7 rounded-md flex items-center justify-center ${stat.bg} ${stat.iconColor}`}
                      >
                        <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </div>
                    </div>
                    <div className="text-xl font-semibold text-[var(--color-text-primary)] tabular-nums tracking-tight">
                      {stat.value}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              {TYPE_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => setTypeFilter(filter.id)}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border transition-colors ${
                    typeFilter === filter.id
                      ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] border-[var(--color-brand-primary)]"
                      : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:border-[var(--color-brand-primary)]/50"
                  }`}
                >
                  {filter.label}
                  <span
                    className={`ml-1.5 tabular-nums ${
                      typeFilter === filter.id ? "opacity-90" : "opacity-60"
                    }`}
                  >
                    {typeCounts[filter.id as keyof typeof typeCounts]}
                  </span>
                </button>
              ))}
              <span className="w-px h-4 bg-[var(--color-border-default)] mx-1 hidden sm:block" />
              {STATUS_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => setStatusFilter(filter.id)}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border transition-colors ${
                    statusFilter === filter.id
                      ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] border-[var(--color-brand-primary)]"
                      : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:border-[var(--color-brand-primary)]/50"
                  }`}
                >
                  {filter.label}
                  <span
                    className={`ml-1.5 tabular-nums ${
                      statusFilter === filter.id ? "opacity-90" : "opacity-60"
                    }`}
                  >
                    {statusCounts[filter.id as keyof typeof statusCounts]}
                  </span>
                </button>
              ))}
            </div>

            {/* Table */}
            <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-2xl shadow-sm overflow-hidden">
              {filtered.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-12 h-12 rounded-full bg-[var(--color-bg-secondary)] flex items-center justify-center">
                    {transactions.length === 0 ? (
                      <CreditCardIcon className="w-5 h-5 text-[var(--color-text-muted)]" />
                    ) : (
                      <SearchIcon className="w-5 h-5 text-[var(--color-text-muted)]" />
                    )}
                  </div>
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">
                    {transactions.length === 0
                      ? "No transactions yet"
                      : "No matching transactions"}
                  </p>
                  <p className="text-[12px] text-[var(--color-text-muted)] max-w-xs">
                    {transactions.length === 0
                      ? "Money received into and withdrawn from your wallet will show up here."
                      : "Try a different combination of filters."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[720px]">
                    <table className="w-full text-sm">
                      <thead className="bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] uppercase text-[11px] tracking-wider">
                        <tr>
                          <th className="py-3 px-4 text-left font-medium">
                            Transaction
                          </th>
                          <th className="py-3 px-4 text-left font-medium">
                            Type
                          </th>
                          <th className="py-3 px-4 text-left font-medium">
                            Status
                          </th>
                          <th className="py-3 px-4 text-left font-medium">
                            Date
                          </th>
                          <th className="py-3 px-4 text-right font-medium">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border-default)]/60">
                        {pageRows.map((txn) => (
                          <tr
                            key={txn.id}
                            className="hover:bg-[var(--color-bg-secondary)]/60 transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[var(--color-bg-secondary)] flex items-center justify-center flex-shrink-0">
                                  {getTypeIcon(txn.type)}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[13px] font-medium text-[var(--color-text-primary)] truncate">
                                    {txn.description}
                                  </p>
                                  <p className="text-[11px] text-[var(--color-text-muted)] truncate font-mono">
                                    {txn.paystack_reference}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className="text-[13px] text-[var(--color-text-secondary)] capitalize">
                                {txn.type}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_META[txn.status].badge}`}
                              >
                                {STATUS_META[txn.status].icon}
                                {STATUS_META[txn.status].label}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-[12px] text-[var(--color-text-secondary)] tabular-nums">
                              {formatDateTime(txn.timestamp)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span
                                className={`text-[13px] font-semibold tabular-nums ${
                                  txn.type === "withdrawal"
                                    ? "text-[var(--color-danger)]"
                                    : "text-[var(--color-success)]"
                                }`}
                              >
                                {txn.type === "withdrawal" ? "−" : "+"}
                                {formatAmount(txn.amount)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Compact Pagination */}
              {filtered.length > 0 && (
                <div className="flex justify-between items-center px-4 py-2.5 border-t border-[var(--color-border-default)] bg-[var(--color-bg-surface)]">
                  <span className="text-[12px] text-[var(--color-text-muted)]">
                    Showing{" "}
                    <span className="font-medium text-[var(--color-text-primary)]">
                      {startItem}
                    </span>{" "}
                    –{" "}
                    <span className="font-medium text-[var(--color-text-primary)]">
                      {endItem}
                    </span>{" "}
                    of{" "}
                    <span className="font-medium text-[var(--color-text-primary)]">
                      {filtered.length}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setPage((p) => Math.max(p - 1, 1))}
                      disabled={page <= 1}
                      className="px-2.5 py-1 border border-[var(--color-border-strong)] bg-white dark:bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-secondary)] dark:hover:bg-[var(--color-border-default)] text-[var(--color-text-primary)] rounded-[4px] text-[12px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                    >
                      Prev
                    </button>
                    <button
                      onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                      disabled={page >= totalPages}
                      className="px-2.5 py-1 border border-[var(--color-border-strong)] bg-white dark:bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-secondary)] dark:hover:bg-[var(--color-border-default)] text-[var(--color-text-primary)] rounded-[4px] text-[12px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default TransactionsPage;
