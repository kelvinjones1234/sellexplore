"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  MailIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  StoreIcon,
  UsersIcon,
  XCircleIcon,
  XIcon,
} from "@/src/components/icons";
import type { EmailCategory, EmailHealthStatus } from "@/src/lib/email/types";
import {
  getEmailLogsAction,
  sendTestEmailAction,
  sendVendorNotificationAction,
  type AdminVendorOption,
  type SerializedEmailLog,
  type VendorSegment,
} from "../actions";

interface AdminNotificationsClientProps {
  adminEmail: string;
  initialHealth: EmailHealthStatus;
  vendors: AdminVendorOption[];
  segmentCounts: Record<VendorSegment, number>;
  initialLogs: SerializedEmailLog[];
  initialTotal: number;
  pageSize: number;
}

type CategoryFilter = "ALL" | EmailCategory;
type StatusFilter = "ALL" | "SENT" | "FAILED" | "SKIPPED_QUOTA";

const CATEGORY_FILTERS: Array<{ value: CategoryFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "AUTH", label: "Auth" },
  { value: "SECURITY", label: "Security" },
  { value: "ADMIN_VENDOR", label: "Admin Notice" },
  { value: "BILLING", label: "Billing" },
  { value: "MODERATION", label: "Moderation" },
];

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "All Statuses" },
  { value: "SENT", label: "Sent" },
  { value: "FAILED", label: "Failed" },
  { value: "SKIPPED_QUOTA", label: "Skipped Quota" },
];

const SEGMENT_META: Array<{
  value: VendorSegment;
  label: string;
  description: string;
}> = [
  {
    value: "ACTIVE_VENDORS",
    label: "Active Vendors",
    description: "Stores in good standing (not suspended)",
  },
  {
    value: "FLAGGED_VENDORS",
    label: "Flagged Vendors",
    description: "Suspended stores or stores with unlisted products",
  },
  {
    value: "ALL_VENDORS",
    label: "All Vendors",
    description: "Every registered vendor store with an email",
  },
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

function getVendorStatusClasses(status: AdminVendorOption["status"]): string {
  if (status === "ACTIVE") {
    return "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]";
  }
  if (status === "FLAGGED") {
    return "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border-strong)]";
  }
  return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]";
}

export default function AdminNotificationsClient({
  adminEmail,
  initialHealth,
  vendors,
  segmentCounts,
  initialLogs,
  initialTotal,
  pageSize,
}: AdminNotificationsClientProps) {
  const [health, setHealth] = useState<EmailHealthStatus>(initialHealth);

  // Test email state
  const [isTesting, startTestTransition] = useTransition();
  const [testBanner, setTestBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Composer state
  const [mode, setMode] = useState<"SINGLE" | "SEGMENT">("SINGLE");
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorDropdownOpen, setVendorDropdownOpen] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState<string>(
    vendors[0]?.id ?? "",
  );
  const [selectedSegment, setSelectedSegment] =
    useState<VendorSegment>("ACTIVE_VENDORS");
  const [subject, setSubject] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSending, startSendTransition] = useTransition();
  const [sendBanner, setSendBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>(
    {},
  );
  const [logsError, setLogsError] = useState<string | null>(null);
  const [isLoadingLogs, startLogsTransition] = useTransition();

  const selectedVendor = useMemo(
    () => vendors.find((v) => v.id === selectedVendorId) ?? null,
    [vendors, selectedVendorId],
  );

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return vendors.slice(0, 50);
    return vendors
      .filter(
        (v) =>
          v.storeName.toLowerCase().includes(q) ||
          v.vendorName.toLowerCase().includes(q) ||
          v.email.toLowerCase().includes(q),
      )
      .slice(0, 50);
  }, [vendors, vendorSearch]);

  const recipientCount =
    mode === "SINGLE"
      ? selectedVendor
        ? 1
        : 0
      : segmentCounts[selectedSegment];

  const { dailyUsage } = health;
  const nonCriticalCap = Math.max(
    1,
    dailyUsage.dailyLimit - dailyUsage.p0Reserve,
  );
  const usedPct = Math.min(
    100,
    Math.round((dailyUsage.sentToday / Math.max(1, dailyUsage.dailyLimit)) * 100),
  );
  const reserveStartPct = Math.round(
    (nonCriticalCap / Math.max(1, dailyUsage.dailyLimit)) * 100,
  );
  const exceedsQuota = recipientCount > dailyUsage.nonCriticalRemaining;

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
    setTestBanner(null);
    startTestTransition(async () => {
      const res = await sendTestEmailAction();
      if (res.health) setHealth(res.health);
      if (res.ok) {
        setTestBanner({
          type: "success",
          text: `Test email sent to ${res.recipientEmail}.`,
        });
        refreshLogs({ page: 1 });
      } else {
        setTestBanner({
          type: "error",
          text: res.error || "Failed to send test email.",
        });
      }
    });
  };

  const executeSendNotice = () => {
    setSendBanner(null);
    startSendTransition(async () => {
      const res = await sendVendorNotificationAction({
        mode,
        vendorStoreId: mode === "SINGLE" ? selectedVendorId : undefined,
        segment: mode === "SEGMENT" ? selectedSegment : undefined,
        subject,
        messageBody,
        ctaLabel,
        ctaUrl,
      });

      if (res.health) setHealth(res.health);
      setConfirmOpen(false);

      if (!res.ok) {
        setSendBanner({
          type: "error",
          text: res.error || "Unable to send vendor notification.",
        });
        refreshLogs({ page: 1 });
        return;
      }

      setSendBanner({
        type: "success",
        text: `Delivered to ${res.sentCount ?? 0} recipient(s)${
          res.failedCount ? `, ${res.failedCount} failed` : ""
        }${
          res.skippedByQuotaCount
            ? `, ${res.skippedByQuotaCount} skipped by quota`
            : ""
        }.`,
      });
      setSubject("");
      setMessageBody("");
      setCtaLabel("");
      setCtaUrl("");
      refreshLogs({ page: 1 });
    });
  };

  const handleSubmitNotice = (e: React.FormEvent) => {
    e.preventDefault();
    setSendBanner(null);

    if (recipientCount === 0 || exceedsQuota) return;

    if (mode === "SEGMENT" && recipientCount > 1 && !confirmOpen) {
      setConfirmOpen(true);
      return;
    }

    executeSendNotice();
  };

  const toggleExpandLog = (id: string) => {
    setExpandedLogIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startIndex = totalLogs === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalLogs, page * pageSize);

  return (
    <div className="w-full max-w-6xl mx-auto overflow-x-clip space-y-5">
      {/* Page Intro */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.03em] text-[var(--dash-ink)]">
            Transactional Email &amp; Vendor Notices
          </h1>
          <p className="text-[13px] text-[var(--dash-ink-tertiary)] mt-0.5">
            Monitor Brevo delivery quota, send direct vendor notices, and audit
            transactional email logs.
          </p>
        </div>
      </div>

      {/* Top Health & Quota Strip */}
      <section
        aria-label="Email health and quota"
        className="grid grid-cols-1 md:grid-cols-3 gap-3"
      >
        {/* Brevo API Status Card */}
        <div className="bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
                Brevo API
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                {health.configured ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                    <CheckCircle2Icon className="size-3.5 shrink-0" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]">
                    <XCircleIcon className="size-3.5 shrink-0" />
                    Missing
                  </span>
                )}
              </div>
            </div>
            <div className="h-9 w-9 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center shrink-0">
              <MailIcon
                className="size-4 text-[var(--dash-ink-secondary)]"
                strokeWidth={1.75}
              />
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleSendTestEmail}
              disabled={isTesting}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-ink)] flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.96] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
            >
              <RefreshCwIcon
                className={`size-4 shrink-0 ${isTesting ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
              <span>{isTesting ? "Sending Test..." : "Send Test Email"}</span>
            </button>
            <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
              Sends to {adminEmail}
            </p>
            {testBanner && (
              <div
                role="status"
                className={`px-3 py-2 rounded-[10px] text-[12px] font-medium ${
                  testBanner.type === "success"
                    ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]"
                    : "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]"
                }`}
              >
                {testBanner.text}
              </div>
            )}
          </div>
        </div>

        {/* Sender Identity Card */}
        <div className="bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
                Sender Mode
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                {!health.senderConfigured ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]">
                    <AlertCircleIcon className="size-3.5 shrink-0" />
                    Missing Sender
                  </span>
                ) : health.usingFreeGmailDomain ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border-strong)]">
                    <AlertTriangleIcon className="size-3.5 shrink-0" />
                    Gmail Beta
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                    <ShieldCheckIcon className="size-3.5 shrink-0" />
                    Custom Domain
                  </span>
                )}
              </div>
            </div>
            <div className="h-9 w-9 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center shrink-0">
              <ShieldCheckIcon
                className="size-4 text-[var(--dash-ink-secondary)]"
                strokeWidth={1.75}
              />
            </div>
          </div>

          <p className="text-[12.5px] leading-[1.45] text-[var(--dash-ink-tertiary)]">
            {!health.senderConfigured
              ? "Configure BREVO_SENDER_EMAIL in your environment before sending live emails."
              : health.usingFreeGmailDomain
                ? "Using a free Gmail sender address. Verify a custom Riff domain in Brevo for best inbox placement."
                : "Authenticated custom sender domain active for high-deliverability transactional mail."}
          </p>
        </div>

        {/* Today's Quota Card */}
        <div className="bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
                Today&apos;s Quota (UTC)
              </p>
              <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[var(--dash-ink)] tabular-nums">
                {dailyUsage.sentToday}{" "}
                <span className="text-[14px] font-medium text-[var(--dash-ink-tertiary)]">
                  / {dailyUsage.dailyLimit}
                </span>
              </p>
            </div>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)] tabular-nums">
              {dailyUsage.p0Reserve} P0 Auth Reserve
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="relative h-2.5 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${usedPct}%`,
                  backgroundColor:
                    dailyUsage.nonCriticalRemaining === 0
                      ? "var(--dash-danger)"
                      : "var(--dash-brand)",
                }}
              />
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-0.5 bg-[var(--dash-ink)]"
                style={{ left: `${reserveStartPct}%` }}
                title={`Non-critical cap (${nonCriticalCap})`}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
              <span>
                <strong className="font-semibold text-[var(--dash-ink)]">
                  {dailyUsage.nonCriticalRemaining}
                </strong>{" "}
                for admin/alerts
              </span>
              <span>
                <strong className="font-semibold text-[var(--dash-ink)]">
                  {dailyUsage.remaining}
                </strong>{" "}
                total left
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Send Notice to Vendors Card */}
      <section
        aria-label="Send notice to vendors"
        className="bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] p-4 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)]">
              Send Notice to Vendors
            </h2>
            <p className="text-[13px] text-[var(--dash-ink-tertiary)] mt-0.5">
              Dispatch an official transactional notice to one vendor or a
              targeted store segment.
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Recipient selection mode"
            className="inline-flex p-1 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "SINGLE"}
              onClick={() => {
                setMode("SINGLE");
                setConfirmOpen(false);
                setSendBanner(null);
              }}
              className={`min-h-[44px] px-4 rounded-full text-[13px] font-medium flex items-center gap-1.5 transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
                mode === "SINGLE"
                  ? "bg-[var(--dash-brand)] text-white"
                  : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <StoreIcon className="size-4 shrink-0" strokeWidth={1.75} />
              <span>Single Vendor</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "SEGMENT"}
              onClick={() => {
                setMode("SEGMENT");
                setConfirmOpen(false);
                setSendBanner(null);
              }}
              className={`min-h-[44px] px-4 rounded-full text-[13px] font-medium flex items-center gap-1.5 transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
                mode === "SEGMENT"
                  ? "bg-[var(--dash-brand)] text-white"
                  : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <UsersIcon className="size-4 shrink-0" strokeWidth={1.75} />
              <span>Vendor Segment</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitNotice} className="space-y-4">
          {/* Recipient Selector */}
          {mode === "SINGLE" ? (
            <div className="space-y-2">
              <label
                htmlFor="vendor-search-input"
                className="block text-[13px] font-medium text-[var(--dash-ink)]"
              >
                Target Vendor
              </label>

              {selectedVendor && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)]">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                      {selectedVendor.storeName}
                    </p>
                    <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                      {selectedVendor.vendorName} &middot; {selectedVendor.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getVendorStatusClasses(
                        selectedVendor.status,
                      )}`}
                    >
                      {selectedVendor.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVendorDropdownOpen((prev) => !prev)}
                      className="min-h-[44px] px-3 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[12.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
                    >
                      <span>Change</span>
                      <ChevronDownIcon className="size-4 shrink-0" />
                    </button>
                  </div>
                </div>
              )}

              {(!selectedVendor || vendorDropdownOpen) && (
                <div className="rounded-[12px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] p-3 space-y-2.5">
                  <div className="relative">
                    <SearchIcon
                      className="size-4 text-[var(--dash-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="vendor-search-input"
                      type="text"
                      value={vendorSearch}
                      onChange={(e) => setVendorSearch(e.target.value)}
                      placeholder="Search by store name, owner, or email..."
                      className="w-full min-h-[44px] pl-9 pr-9 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[16px] sm:text-[14px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)]"
                    />
                    {vendorSearch && (
                      <button
                        type="button"
                        aria-label="Clear vendor search"
                        onClick={() => setVendorSearch("")}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink)] cursor-pointer"
                      >
                        <XIcon className="size-4" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-56 overflow-y-auto divide-y divide-[var(--dash-border)]">
                    {filteredVendors.length === 0 ? (
                      <p className="py-4 text-center text-[13px] text-[var(--dash-ink-tertiary)]">
                        No vendor stores match &ldquo;{vendorSearch}&rdquo;.
                      </p>
                    ) : (
                      filteredVendors.map((vendor) => {
                        const isSelected = vendor.id === selectedVendorId;
                        return (
                          <button
                            key={vendor.id}
                            type="button"
                            onClick={() => {
                              setSelectedVendorId(vendor.id);
                              setVendorDropdownOpen(false);
                              setConfirmOpen(false);
                            }}
                            className={`w-full min-h-[44px] px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer ${
                              isSelected
                                ? "bg-[var(--dash-brand-soft)]"
                                : "hover:bg-[var(--dash-surface-subtle)]"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                                {vendor.storeName}
                              </p>
                              <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                                {vendor.email}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${getVendorStatusClasses(
                                vendor.status,
                              )}`}
                            >
                              {vendor.status}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                Target Vendor Segment
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SEGMENT_META.map((item) => {
                  const active = selectedSegment === item.value;
                  const count = segmentCounts[item.value];
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        setSelectedSegment(item.value);
                        setConfirmOpen(false);
                      }}
                      className={`min-h-[44px] p-3.5 rounded-[12px] border text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
                        active
                          ? "bg-[var(--dash-brand-soft)] border-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-subtle)] border-[var(--dash-border)] hover:border-[var(--dash-border-strong)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                          {item.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums ${
                            active
                              ? "bg-[var(--dash-brand)] text-white"
                              : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]"
                          }`}
                        >
                          {count}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-1 leading-[1.35]">
                        {item.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Quota Warning */}
          {exceedsQuota && (
            <div
              role="alert"
              className="p-3.5 rounded-[12px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] flex items-start gap-2.5"
            >
              <AlertTriangleIcon
                className="size-4 text-[var(--dash-danger)] shrink-0 mt-0.5"
                strokeWidth={2}
              />
              <div className="text-[13px] text-[var(--dash-danger)] leading-[1.45]">
                <strong className="font-semibold">
                  Quota limit exceeded:
                </strong>{" "}
                This dispatch targets{" "}
                <span className="font-semibold tabular-nums">
                  {recipientCount}
                </span>{" "}
                recipient(s), but only{" "}
                <span className="font-semibold tabular-nums">
                  {dailyUsage.nonCriticalRemaining}
                </span>{" "}
                non-critical email(s) remain today ({dailyUsage.p0Reserve}/day
                is strictly reserved for P0 Auth &amp; Security).
              </div>
            </div>
          )}

          {/* Subject */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="notice-subject"
                className="text-[13px] font-medium text-[var(--dash-ink)]"
              >
                Subject
              </label>
              <span className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                {subject.trim().length} / 140
              </span>
            </div>
            <input
              id="notice-subject"
              type="text"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setConfirmOpen(false);
              }}
              maxLength={140}
              required
              placeholder="e.g., Important update regarding your Riff storefront"
              className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[16px] sm:text-[14px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)]"
            />
          </div>

          {/* Message Body */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="notice-body"
                className="text-[13px] font-medium text-[var(--dash-ink)]"
              >
                Message Body
              </label>
              <span className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                {messageBody.trim().length} / 4000
              </span>
            </div>
            <textarea
              id="notice-body"
              rows={5}
              value={messageBody}
              onChange={(e) => {
                setMessageBody(e.target.value);
                setConfirmOpen(false);
              }}
              maxLength={4000}
              required
              placeholder="Write a clear, concise notice for the vendor(s)..."
              className="w-full p-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[16px] sm:text-[14px] leading-[1.55] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)]"
            />
          </div>

          {/* Optional CTA */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="notice-cta-label"
                className="block text-[13px] font-medium text-[var(--dash-ink)] mb-1.5"
              >
                Optional CTA Label
              </label>
              <input
                id="notice-cta-label"
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                maxLength={60}
                placeholder="e.g., Open Vendor Dashboard"
                className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[16px] sm:text-[14px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>
            <div>
              <label
                htmlFor="notice-cta-url"
                className="block text-[13px] font-medium text-[var(--dash-ink)] mb-1.5"
              >
                Optional CTA URL (https://)
              </label>
              <input
                id="notice-cta-url"
                type="url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://riff.shop/dashboard"
                className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[16px] sm:text-[14px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>
          </div>

          {/* Multi-Recipient Confirmation Prompt */}
          {confirmOpen && mode === "SEGMENT" && recipientCount > 1 && (
            <div className="p-4 rounded-[12px] bg-[var(--dash-warning-soft)] border border-[var(--dash-brand-border)] space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangleIcon
                  className="size-4 text-[var(--dash-warning)] shrink-0 mt-0.5"
                  strokeWidth={2}
                />
                <div className="text-[13px] text-[var(--dash-ink)] leading-[1.5]">
                  <p className="font-semibold">
                    Confirm broadcast to{" "}
                    <span className="tabular-nums">{recipientCount}</span>{" "}
                    vendors
                  </p>
                  <p className="text-[var(--dash-ink-secondary)] mt-0.5">
                    Subject: &ldquo;{subject.trim()}&rdquo; &middot; Remaining
                    non-critical quota after send:{" "}
                    <strong className="tabular-nums">
                      {Math.max(
                        0,
                        dailyUsage.nonCriticalRemaining - recipientCount,
                      )}
                    </strong>
                    .
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={executeSendNotice}
                  disabled={isSending}
                  className="min-h-[44px] px-4 rounded-[10px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[13px] font-semibold flex items-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.96] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
                >
                  <span className="tabular-nums">
                    {isSending
                      ? "Sending Broadcast..."
                      : `Confirm & Send to ${recipientCount} Vendors`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  disabled={isSending}
                  className="min-h-[44px] px-4 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Feedback Banner */}
          {sendBanner && (
            <div
              role="status"
              className={`p-3.5 rounded-[12px] text-[13px] font-medium ${
                sendBanner.type === "success"
                  ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]"
                  : "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]"
              }`}
            >
              {sendBanner.text}
            </div>
          )}

          {/* Submit Row */}
          {!confirmOpen && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                Recipients:{" "}
                <strong className="font-semibold text-[var(--dash-ink)]">
                  {recipientCount}
                </strong>{" "}
                &middot; Priority: <strong className="font-semibold">P2_NORMAL</strong>
              </p>

              <button
                type="submit"
                disabled={isSending || recipientCount === 0 || exceedsQuota}
                className="min-h-[44px] px-5 rounded-[10px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.96] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
              >
                <span className="tabular-nums">
                  {isSending
                    ? "Sending..."
                    : mode === "SEGMENT" && recipientCount > 1
                      ? `Review & Send (${recipientCount})`
                      : "Send Notice"}
                </span>
                <ArrowRightIcon className="size-4 shrink-0" strokeWidth={2} />
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Email Delivery Logs Card */}
      <section
        aria-label="Email delivery logs"
        className="bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)]">
              Email Delivery Logs
            </h2>
            <p className="text-[13px] text-[var(--dash-ink-tertiary)] mt-0.5 tabular-nums">
              {totalLogs} total log{totalLogs === 1 ? "" : "s"} recorded
            </p>
          </div>

          <button
            type="button"
            onClick={() => refreshLogs({})}
            disabled={isLoadingLogs}
            className="min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
          >
            <RefreshCwIcon
              className={`size-4 shrink-0 ${isLoadingLogs ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Category Filter Pills */}
        <div
          role="group"
          aria-label="Filter logs by category"
          className="flex flex-wrap gap-2"
        >
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.value);
                  refreshLogs({ category: cat.value, page: 1 });
                }}
                className={`min-h-[44px] px-3.5 rounded-full text-[12.5px] font-medium border transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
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

        {/* Status Filter Pills + Recipient Search */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div
            role="group"
            aria-label="Filter logs by status"
            className="flex flex-wrap gap-2"
          >
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st.value;
              return (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st.value);
                    refreshLogs({ status: st.value, page: 1 });
                  }}
                  className={`min-h-[44px] px-3 rounded-[10px] text-[12.5px] font-medium border transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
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
              refreshLogs({ search: searchQuery, page: 1 });
            }}
            className="flex items-center gap-2 w-full lg:w-auto"
          >
            <div className="relative flex-1 lg:w-64">
              <SearchIcon
                className="size-4 text-[var(--dash-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search recipient email..."
                aria-label="Search recipient email"
                className="w-full min-h-[44px] pl-9 pr-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[16px] sm:text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>
            <button
              type="submit"
              disabled={isLoadingLogs}
              className="min-h-[44px] px-4 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-ink)] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
            >
              Search
            </button>
          </form>
        </div>

        {logsError && (
          <div
            role="alert"
            className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)] text-[13px]"
          >
            {logsError}
          </div>
        )}

        {/* Empty State */}
        {logs.length === 0 ? (
          <div className="py-10 text-center rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            <ClockIcon
              className="size-6 text-[var(--dash-ink-muted)] mx-auto mb-2"
              strokeWidth={1.6}
            />
            <p className="text-[14px] font-medium text-[var(--dash-ink)]">
              No matching email logs found
            </p>
            <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] mt-0.5">
              Adjust your category, status, or search filter.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-[12px] border border-[var(--dash-border)]">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)] text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--dash-ink-tertiary)]">
                    <th className="py-3 px-3.5">Timestamp</th>
                    <th className="py-3 px-3.5">Recipient</th>
                    <th className="py-3 px-3.5">Category</th>
                    <th className="py-3 px-3.5">Template</th>
                    <th className="py-3 px-3.5">Status</th>
                    <th className="py-3 px-3.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)] text-[13px]">
                  {logs.map((log) => {
                    const hasError = Boolean(log.errorMessage);
                    const isExpanded = Boolean(expandedLogIds[log.id]);

                    return (
                      <React.Fragment key={log.id}>
                        <tr className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150">
                          <td className="py-3 px-3.5 whitespace-nowrap text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                            {formatLogTimestamp(log.createdAt)}
                          </td>
                          <td className="py-3 px-3.5 max-w-[230px]">
                            <p className="font-medium text-[var(--dash-ink)] truncate">
                              {log.recipientEmail}
                            </p>
                            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
                              {log.subject}
                            </p>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${getCategoryPillClasses(
                                log.category,
                              )}`}
                            >
                              {log.category}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap text-[12px] font-mono text-[var(--dash-ink-secondary)]">
                            {log.templateKey}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusPillClasses(
                                log.status,
                              )}`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap text-right">
                            {hasError ? (
                              <button
                                type="button"
                                onClick={() => toggleExpandLog(log.id)}
                                title={log.errorMessage ?? undefined}
                                aria-expanded={isExpanded}
                                className="min-h-[44px] px-2.5 rounded-[8px] text-[12px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] inline-flex items-center gap-1 cursor-pointer"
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
                        {hasError && isExpanded && (
                          <tr className="bg-[var(--dash-danger-soft)]">
                            <td colSpan={6} className="px-4 py-2.5">
                              <p className="text-[12px] text-[var(--dash-danger)] font-mono break-all">
                                {log.errorMessage}
                              </p>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (360px safe) */}
            <div className="md:hidden space-y-2.5">
              {logs.map((log) => {
                const hasError = Boolean(log.errorMessage);
                const isExpanded = Boolean(expandedLogIds[log.id]);

                return (
                  <div
                    key={log.id}
                    className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                          {log.recipientEmail}
                        </p>
                        <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums mt-0.5">
                          {formatLogTimestamp(log.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${getStatusPillClasses(
                          log.status,
                        )}`}
                      >
                        {log.status}
                      </span>
                    </div>

                    <p className="text-[12.5px] text-[var(--dash-ink-secondary)] line-clamp-2">
                      {log.subject}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${getCategoryPillClasses(
                            log.category,
                          )}`}
                        >
                          {log.category}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--dash-ink-tertiary)]">
                          {log.templateKey}
                        </span>
                      </div>

                      {hasError && (
                        <button
                          type="button"
                          onClick={() => toggleExpandLog(log.id)}
                          className="min-h-[44px] px-2.5 rounded-[8px] text-[12px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{isExpanded ? "Hide Error" : "View Error"}</span>
                          <ChevronDownIcon
                            className={`size-3.5 transition-transform duration-150 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {hasError && isExpanded && (
                      <div className="p-2.5 rounded-[8px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)]">
                        <p className="text-[11.5px] text-[var(--dash-danger)] font-mono break-all">
                          {log.errorMessage}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
            Showing {startIndex}&ndash;{endIndex} of {totalLogs}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || isLoadingLogs}
              onClick={() => refreshLogs({ page: page - 1 })}
              className="min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
            >
              <ChevronLeftIcon className="size-4 shrink-0" />
              <span>Previous</span>
            </button>
            <span className="px-2 text-[12.5px] font-medium text-[var(--dash-ink-secondary)] tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || isLoadingLogs}
              onClick={() => refreshLogs({ page: page + 1 })}
              className="min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRightIcon className="size-4 shrink-0" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
