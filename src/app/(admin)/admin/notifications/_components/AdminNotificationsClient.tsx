"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  FileTextIcon,
  MailIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type { EmailHealthStatus } from "@/src/lib/email/types";
import AdminPageHeader from "../../components/admin-page-header";
import {
  getEmailLogsAction,
  sendTestEmailAction,
  type AdminVendorOption,
  type SerializedEmailLog,
  type VendorSegment,
} from "../actions";
import {
  EmailDeliveryLogs,
  type CategoryFilter,
  type StatusFilter,
} from "./EmailDeliveryLogs";
import { EmailHealthStrip } from "./EmailHealthStrip";
import { VendorNoticeComposer } from "./VendorNoticeComposer";

interface AdminNotificationsClientProps {
  adminEmail: string;
  initialHealth: EmailHealthStatus;
  vendors: AdminVendorOption[];
  segmentCounts: Record<VendorSegment, number>;
  initialLogs: SerializedEmailLog[];
  initialTotal: number;
  pageSize: number;
}

type WorkspaceTab = "COMPOSE" | "LOGS";

export default function AdminNotificationsClient({
  adminEmail,
  initialHealth,
  vendors,
  segmentCounts,
  initialLogs,
  initialTotal,
  pageSize,
}: AdminNotificationsClientProps) {
  const { showToast } = useToast();
  const [health, setHealth] = useState<EmailHealthStatus>(initialHealth);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("COMPOSE");

  // Test email state
  const [isTesting, startTestTransition] = useTransition();

  // Logs state
  const [logs, setLogs] = useState<SerializedEmailLog[]>(initialLogs);
  const [totalLogs, setTotalLogs] = useState<number>(initialTotal);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(
    Math.max(1, Math.ceil(initialTotal / pageSize)),
  );
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [logsError, setLogsError] = useState<string | null>(null);
  const [isLoadingLogs, startLogsTransition] = useTransition();

  const hasFailedLogs = useMemo(
    () => logs.some((log) => log.status === "FAILED"),
    [logs],
  );

  const refreshLogs = (next: {
    category?: CategoryFilter;
    status?: StatusFilter;
    search?: string;
    page?: number;
  }) => {
    const targetCategory = next.category ?? categoryFilter;
    const targetStatus = next.status ?? statusFilter;
    const targetSearch = next.search ?? searchQuery;
    const targetPage = next.page ?? page;

    startLogsTransition(async () => {
      setLogsError(null);
      const res = await getEmailLogsAction({
        category: targetCategory,
        status: targetStatus,
        search: targetSearch,
        page: targetPage,
        pageSize,
      });

      if (!res.ok) {
        setLogsError(res.error);
        showToast("Could not load logs", res.error, "error");
        return;
      }

      setLogs(res.logs);
      setTotalLogs(res.total);
      setPage(res.page);
      setTotalPages(res.totalPages);
      setHealth(res.health);
    });
  };

  const handleSendTestEmail = () => {
    startTestTransition(async () => {
      const res = await sendTestEmailAction();
      if (res.health) setHealth(res.health);
      if (res.ok) {
        showToast(
          "Test email sent",
          `Test email sent to ${res.recipientEmail}.`,
          "success",
        );
        refreshLogs({ page: 1 });
      } else {
        showToast(
          "Test email failed",
          res.error || "Failed to send test email.",
          "error",
        );
      }
    });
  };

  const handleResetFilters = () => {
    setCategoryFilter("ALL");
    setStatusFilter("ALL");
    setSearchQuery("");
    refreshLogs({
      category: "ALL",
      status: "ALL",
      search: "",
      page: 1,
    });
  };

  return (
    <div className="w-full max-w-6xl mx-auto overflow-x-clip space-y-5">
      <AdminPageHeader
        title="Notifications"
        subtitle="Monitor Brevo delivery quota, dispatch vendor notices, and audit transactional logs."
        stackActionsOnMobile
        actions={
          <button
            type="button"
            onClick={handleSendTestEmail}
            disabled={isTesting}
            title={`Send test email to ${adminEmail}`}
            className="dash-btn-secondary min-h-[44px] px-4 inline-flex items-center justify-center gap-2 w-full sm:w-auto disabled:opacity-60"
          >
            <RefreshCwIcon
              className={`size-4 shrink-0 ${isTesting ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            <span>{isTesting ? "Sending Test..." : "Send Test Email"}</span>
          </button>
        }
      />

      <EmailHealthStrip health={health} adminEmail={adminEmail} />

      {/* Workspace Tab Switcher */}
      <div className="flex items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Notifications workspace"
          className="grid grid-cols-2 sm:inline-flex p-1 rounded-[12px] bg-[var(--dash-surface-inset)] w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            id="tab-compose"
            aria-controls="panel-compose"
            aria-selected={activeTab === "COMPOSE"}
            onClick={() => setActiveTab("COMPOSE")}
            className={`min-h-[44px] sm:min-h-[38px] px-4 rounded-[9px] text-[13px] font-medium flex items-center justify-center gap-2 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
              activeTab === "COMPOSE"
                ? "bg-[var(--dash-surface)] text-[var(--dash-ink)]"
                : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <MailIcon className="size-4 shrink-0" strokeWidth={1.75} />
            <span>Compose Notice</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-logs"
            aria-controls="panel-logs"
            aria-selected={activeTab === "LOGS"}
            onClick={() => setActiveTab("LOGS")}
            className={`min-h-[44px] sm:min-h-[38px] px-4 rounded-[9px] text-[13px] font-medium flex items-center justify-center gap-2 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
              activeTab === "LOGS"
                ? "bg-[var(--dash-surface)] text-[var(--dash-ink)]"
                : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <FileTextIcon className="size-4 shrink-0" strokeWidth={1.75} />
            <span>Delivery Logs</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)] tabular-nums">
              {hasFailedLogs && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[var(--dash-danger)]"
                />
              )}
              {totalLogs}
            </span>
          </button>
        </div>
      </div>

      {/* Keep both panels mounted so notice drafts survive tab switches */}
      <div
        id="panel-compose"
        role="tabpanel"
        aria-labelledby="tab-compose"
        className={activeTab === "COMPOSE" ? "block" : "hidden"}
      >
        <VendorNoticeComposer
          health={health}
          vendors={vendors}
          segmentCounts={segmentCounts}
          onHealthUpdate={setHealth}
          onDispatched={() => refreshLogs({ page: 1 })}
        />
      </div>

      <div
        id="panel-logs"
        role="tabpanel"
        aria-labelledby="tab-logs"
        className={activeTab === "LOGS" ? "block" : "hidden"}
      >
        <EmailDeliveryLogs
          logs={logs}
          totalLogs={totalLogs}
          page={page}
          pageSize={pageSize}
          totalPages={totalPages}
          categoryFilter={categoryFilter}
          statusFilter={statusFilter}
          searchQuery={searchQuery}
          isLoadingLogs={isLoadingLogs}
          logsError={logsError}
          onCategoryChange={(cat) => {
            setCategoryFilter(cat);
            refreshLogs({ category: cat, page: 1 });
          }}
          onStatusChange={(st) => {
            setStatusFilter(st);
            refreshLogs({ status: st, page: 1 });
          }}
          onSearchChange={setSearchQuery}
          onSearchSubmit={(query) => {
            refreshLogs({ search: query, page: 1 });
          }}
          onResetFilters={handleResetFilters}
          onRefresh={() => refreshLogs({})}
          onPageChange={(nextPage) => refreshLogs({ page: nextPage })}
        />
      </div>
    </div>
  );
}
