"use client";

import React, { useState } from "react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CopyIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { useToast } from "@/src/context/toast-context";
import type { EmailCategory } from "@/src/lib/email/types";
import type { SerializedEmailLog } from "../actions";

export type CategoryFilter = "ALL" | EmailCategory;
export type StatusFilter = "ALL" | "SENT" | "FAILED" | "SKIPPED_QUOTA";

interface EmailDeliveryLogsProps {
  logs: SerializedEmailLog[];
  totalLogs: number;
  page: number;
  pageSize: number;
  totalPages: number;
  categoryFilter: CategoryFilter;
  statusFilter: StatusFilter;
  searchQuery: string;
  isLoadingLogs: boolean;
  logsError: string | null;
  onCategoryChange: (category: CategoryFilter) => void;
  onStatusChange: (status: StatusFilter) => void;
  onSearchChange: (search: string) => void;
  onSearchSubmit: (search: string) => void;
  onResetFilters: () => void;
  onRefresh: () => void;
  onPageChange: (nextPage: number) => void;
}

const CATEGORY_FILTERS: Array<{ value: CategoryFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "AUTH", label: "Auth" },
  { value: "SECURITY", label: "Security" },
  { value: "ADMIN_VENDOR", label: "Admin Notice" },
  { value: "BILLING", label: "Billing" },
  { value: "MODERATION", label: "Moderation" },
  { value: "SYSTEM", label: "System" },
];

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "All Statuses" },
  { value: "SENT", label: "Sent" },
  { value: "FAILED", label: "Failed" },
  { value: "SKIPPED_QUOTA", label: "Skipped Quota" },
];

function formatLogTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function getCategoryPillClasses(category: EmailCategory): string {
  switch (category) {
    case "SECURITY":
    case "MODERATION":
      return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]";
    case "BILLING":
      return "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border-strong)]";
    case "ADMIN_VENDOR":
      return "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)]";
    default:
      return "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]";
  }
}

function getStatusPillClasses(status: SerializedEmailLog["status"]): string {
  if (status === "SENT") {
    return "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]";
  }
  if (status === "FAILED") {
    return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]";
  }
  return "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border-strong)]";
}

export function EmailDeliveryLogs({
  logs,
  totalLogs,
  page,
  pageSize,
  totalPages,
  categoryFilter,
  statusFilter,
  searchQuery,
  isLoadingLogs,
  logsError,
  onCategoryChange,
  onStatusChange,
  onSearchChange,
  onSearchSubmit,
  onResetFilters,
  onRefresh,
  onPageChange,
}: EmailDeliveryLogsProps) {
  const { showToast } = useToast();
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>(
    {},
  );

  const hasActiveFilters =
    categoryFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    searchQuery.trim() !== "";

  const startIndex = totalLogs === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalLogs, page * pageSize);

  const toggleExpandLog = (id: string) => {
    setExpandedLogIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyError = async (errorText: string) => {
    try {
      await navigator.clipboard.writeText(errorText);
      showToast("Copied", "Error details copied to clipboard.", "info");
    } catch {
      showToast("Copy failed", "Unable to access clipboard.", "error");
    }
  };

  return (
    <section
      aria-label="Email delivery logs"
      className="dash-card overflow-hidden"
    >
      {/* Toolbar Header */}
      <div className="p-4 sm:p-5 border-b border-[var(--dash-border)] space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="dash-section-title">Email Delivery Logs</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)] tabular-nums">
              {totalLogs} recorded
            </span>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                disabled={isLoadingLogs}
                className="min-h-[44px] sm:min-h-[38px] px-3 rounded-full text-[12.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoadingLogs}
              className="dash-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCwIcon
                className={`size-4 shrink-0 ${isLoadingLogs ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Category Filter Rail */}
        <div
          role="group"
          aria-label="Filter logs by category"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap"
        >
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => onCategoryChange(cat.value)}
                className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-[12.5px] font-medium border shrink-0 whitespace-nowrap transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
                  active
                    ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                    : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Status Filter Rail + Recipient Search */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div
            role="group"
            aria-label="Filter logs by status"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap"
          >
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st.value;
              return (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => onStatusChange(st.value)}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-[10px] text-[12.5px] font-medium border shrink-0 whitespace-nowrap transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
                    active
                      ? "bg-[var(--dash-ink)] text-white border-[var(--dash-ink)]"
                      : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit(searchQuery);
            }}
            className="flex items-center gap-2 w-full lg:w-auto"
          >
            <div className="relative flex-1 lg:w-72">
              <FloatingLabelInput
                id="logs-recipient-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search recipient email"
                aria-label="Search recipient email"
                icon={<SearchIcon strokeWidth={1.75} />}
                className="pr-10 text-[16px] sm:text-sm [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    onSearchChange("");
                    onSearchSubmit("");
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink)] cursor-pointer rounded-[8px]"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isLoadingLogs}
              className="h-12 px-4 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-ink)] transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Inline Error Banner */}
      {logsError && (
        <div className="px-4 sm:px-5 pt-4">
          <div
            role="alert"
            className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)] text-[13px] flex flex-wrap items-center justify-between gap-2"
          >
            <span>{logsError}</span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoadingLogs}
              className="min-h-[36px] px-3 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-danger-border)] text-[12px] font-semibold text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Empty State or Data View */}
      {logs.length === 0 ? (
        <div className="py-12 px-4 text-center">
          <div className="h-10 w-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3">
            <ClockIcon
              className="size-5 text-[var(--dash-ink-muted)]"
              strokeWidth={1.6}
            />
          </div>
          <p className="text-[14px] font-semibold text-[var(--dash-ink)]">
            No matching email logs found
          </p>
          <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] mt-1 max-w-sm mx-auto">
            {hasActiveFilters
              ? "No delivery events matched your active category, status, or search filters."
              : "Transactional emails dispatched from Riff will appear here."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="dash-btn-secondary min-h-[40px] px-4 mt-4 inline-flex items-center justify-center"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div
          className={`transition-opacity duration-150 ${
            isLoadingLogs ? "opacity-60" : "opacity-100"
          }`}
        >
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)] text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--dash-ink-tertiary)]">
                  <th className="py-3 px-4">Recipient &amp; Subject</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Template</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--dash-border)] text-[13px]">
                {logs.map((log) => {
                  const hasError = Boolean(log.errorMessage);
                  const isExpanded = Boolean(expandedLogIds[log.id]);

                  return (
                    <React.Fragment key={log.id}>
                      <tr className="hover:bg-[var(--dash-surface-subtle)] transition-[background-color] duration-150">
                        <td className="py-3 px-4 max-w-[260px]">
                          <p className="font-medium text-[var(--dash-ink)] truncate">
                            {log.recipientEmail}
                          </p>
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                            {log.subject}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${getCategoryPillClasses(
                              log.category,
                            )}`}
                          >
                            {log.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-[12px] font-mono text-[var(--dash-ink-secondary)]">
                          {log.templateKey}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusPillClasses(
                              log.status,
                            )}`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                          {formatLogTimestamp(log.createdAt)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          {hasError ? (
                            <button
                              type="button"
                              onClick={() => toggleExpandLog(log.id)}
                              title={log.errorMessage ?? undefined}
                              aria-expanded={isExpanded}
                              className="min-h-[38px] px-2.5 rounded-[8px] text-[12px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] inline-flex items-center gap-1 cursor-pointer transition-[background-color] duration-150"
                            >
                              <span>
                                {isExpanded ? "Hide Error" : "View Error"}
                              </span>
                              <ChevronDownIcon
                                className={`size-3.5 transition-transform duration-150 ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          ) : (
                            <span className="text-[11.5px] text-[var(--dash-ink-muted)] font-mono">
                              {log.providerMessageId
                                ? log.providerMessageId.slice(0, 14)
                                : "OK"}
                            </span>
                          )}
                        </td>
                      </tr>
                      {hasError && isExpanded && log.errorMessage && (
                        <tr className="bg-[var(--dash-danger-soft)]">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-[12px] text-[var(--dash-danger)] font-mono break-all leading-[1.5]">
                                {log.errorMessage}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyError(log.errorMessage as string)
                                }
                                className="shrink-0 min-h-[32px] px-2.5 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-danger-border)] text-[11.5px] font-medium text-[var(--dash-danger)] inline-flex items-center gap-1.5 hover:bg-[var(--dash-danger-soft)] cursor-pointer"
                              >
                                <CopyIcon className="size-3.5" strokeWidth={1.75} />
                                <span>Copy</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Native Feed (360px safe) */}
          <div className="md:hidden divide-y divide-[var(--dash-border)]">
            {logs.map((log) => {
              const hasError = Boolean(log.errorMessage);
              const isExpanded = Boolean(expandedLogIds[log.id]);

              return (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate min-w-0 flex-1">
                      {log.recipientEmail}
                    </p>
                    <span
                      className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${getStatusPillClasses(
                        log.status,
                      )}`}
                    >
                      {log.status}
                    </span>
                  </div>

                  <p className="text-[13px] text-[var(--dash-ink-secondary)] line-clamp-2 break-words">
                    {log.subject}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${getCategoryPillClasses(
                          log.category,
                        )}`}
                      >
                        {log.category}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--dash-ink-tertiary)] truncate">
                        {log.templateKey}
                      </span>
                    </div>

                    <span className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0">
                      {formatLogTimestamp(log.createdAt)}
                    </span>
                  </div>

                  {hasError && (
                    <div className="pt-1 space-y-2">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpandLog(log.id)}
                        className="min-h-[44px] px-3 rounded-[9px] bg-[var(--dash-danger-soft)]/70 border border-[var(--dash-danger-border)] text-[12px] font-medium text-[var(--dash-danger)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{isExpanded ? "Hide Error" : "View Error"}</span>
                        <ChevronDownIcon
                          className={`size-3.5 transition-transform duration-150 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isExpanded && log.errorMessage && (
                        <div className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] space-y-2">
                          <p className="text-[11.5px] text-[var(--dash-danger)] font-mono break-all leading-[1.45]">
                            {log.errorMessage}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyError(log.errorMessage as string)
                            }
                            className="min-h-[36px] px-2.5 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-danger-border)] text-[11.5px] font-medium text-[var(--dash-danger)] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CopyIcon className="size-3.5" strokeWidth={1.75} />
                            <span>Copy error</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pagination Footer */}
      <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] tabular-nums text-center sm:text-left">
          Showing {startIndex}&ndash;{endIndex} of {totalLogs}
        </p>
        <div className="grid grid-cols-3 sm:flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || isLoadingLogs}
            onClick={() => onPageChange(page - 1)}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-center gap-1 disabled:opacity-45 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer"
          >
            <ChevronLeftIcon className="size-4 shrink-0" />
            <span>Previous</span>
          </button>
          <span className="px-2 text-[12.5px] font-medium text-[var(--dash-ink-secondary)] tabular-nums text-center">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || isLoadingLogs}
            onClick={() => onPageChange(page + 1)}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-center gap-1 disabled:opacity-45 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer"
          >
            <span>Next</span>
            <ChevronRightIcon className="size-4 shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
}
