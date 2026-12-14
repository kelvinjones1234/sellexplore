"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  AlertTriangleIcon,
  CheckIcon,
  ChevronDownIcon,
  LinkIcon,
  PlusIcon,
  SearchIcon,
  StoreIcon,
  UsersIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import { useToast } from "@/src/context/toast-context";
import type { EmailHealthStatus } from "@/src/lib/email/types";
import {
  sendVendorNotificationAction,
  type AdminVendorOption,
  type VendorSegment,
} from "../actions";

interface VendorNoticeComposerProps {
  health: EmailHealthStatus;
  vendors: AdminVendorOption[];
  segmentCounts: Record<VendorSegment, number>;
  onHealthUpdate: (health: EmailHealthStatus) => void;
  onDispatched: () => void;
}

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

function getVendorStatusClasses(status: AdminVendorOption["status"]): string {
  if (status === "ACTIVE") {
    return "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]";
  }
  if (status === "FLAGGED") {
    return "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border-strong)]";
  }
  return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]";
}

function getMonogram(label: string): string {
  const cleaned = label.trim();
  if (!cleaned) return "V";
  return cleaned.charAt(0).toUpperCase();
}

export function VendorNoticeComposer({
  health,
  vendors,
  segmentCounts,
  onHealthUpdate,
  onDispatched,
}: VendorNoticeComposerProps) {
  const { showToast } = useToast();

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
  const [ctaExpanded, setCtaExpanded] = useState(false);
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSending, startSendTransition] = useTransition();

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
  const exceedsQuota = recipientCount > dailyUsage.nonCriticalRemaining;
  const remainingAfterSend = Math.max(
    0,
    dailyUsage.nonCriticalRemaining - recipientCount,
  );

  const selectedSegmentMeta = SEGMENT_META.find(
    (item) => item.value === selectedSegment,
  );

  const audienceLabel =
    mode === "SINGLE"
      ? (selectedVendor?.storeName ?? "No vendor selected")
      : (selectedSegmentMeta?.label ?? "Vendor Segment");

  const previewRecipientLine =
    mode === "SINGLE"
      ? (selectedVendor?.email ?? "Select a vendor")
      : `${recipientCount} ${selectedSegmentMeta?.label.toLowerCase() ?? "vendors"}`;

  const executeSendNotice = () => {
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

      if (res.health) onHealthUpdate(res.health);
      setConfirmOpen(false);

      if (!res.ok) {
        showToast(
          "Could not send notice",
          res.error || "Unable to send vendor notification.",
          "error",
        );
        onDispatched();
        return;
      }

      const hasPartialIssues =
        Boolean(res.failedCount) || Boolean(res.skippedByQuotaCount);
      showToast(
        hasPartialIssues
          ? "Vendor notice partially sent"
          : "Vendor notice sent",
        `Delivered to ${res.sentCount ?? 0} recipient(s)${
          res.failedCount ? `, ${res.failedCount} failed` : ""
        }${
          res.skippedByQuotaCount
            ? `, ${res.skippedByQuotaCount} skipped by quota`
            : ""
        }.`,
        hasPartialIssues ? "warning" : "success",
      );

      setSubject("");
      setMessageBody("");
      setCtaLabel("");
      setCtaUrl("");
      setCtaExpanded(false);
      onDispatched();
    });
  };

  const handleSubmitNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (recipientCount === 0 || exceedsQuota) return;

    if (mode === "SEGMENT" && recipientCount > 1 && !confirmOpen) {
      setConfirmOpen(true);
      return;
    }

    executeSendNotice();
  };

  return (
    <form
      onSubmit={handleSubmitNotice}
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start"
    >
      {/* Left Column: Composer Fields */}
      <div className="lg:col-span-8 dash-card p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="dash-section-title">Compose Vendor Notice</h2>
            <p className="dash-body-sm mt-0.5">
              Official transactional email sent via Brevo.
            </p>
          </div>

          {/* Mode Segmented Switcher */}
          <div
            role="tablist"
            aria-label="Recipient selection mode"
            className="grid grid-cols-2 sm:inline-flex p-1 rounded-[12px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "SINGLE"}
              onClick={() => {
                setMode("SINGLE");
                setConfirmOpen(false);
              }}
              className={`min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[9px] text-[13px] font-medium flex items-center justify-center gap-1.5 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
                mode === "SINGLE"
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)]"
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
              }}
              className={`min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[9px] text-[13px] font-medium flex items-center justify-center gap-1.5 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)] ${
                mode === "SEGMENT"
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)]"
                  : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <UsersIcon className="size-4 shrink-0" strokeWidth={1.75} />
              <span>Vendor Segment</span>
            </button>
          </div>
        </div>

        {/* Recipient Selector */}
        {mode === "SINGLE" ? (
          <div className="space-y-2.5">
            <p className="text-[13px] font-medium text-[var(--dash-ink)]">
              Target Vendor
            </p>

            {selectedVendor && (
              <button
                type="button"
                aria-expanded={vendorDropdownOpen}
                onClick={() => setVendorDropdownOpen((prev) => !prev)}
                className="w-full min-h-[60px] rounded-[12px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)]/75 px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-[background-color,transform] duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    aria-hidden="true"
                    className="w-9 h-9 rounded-full bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] font-semibold text-[13px] shrink-0 flex items-center justify-center"
                  >
                    {getMonogram(selectedVendor.storeName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                        {selectedVendor.storeName}
                      </span>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10.5px] font-semibold leading-none ${getVendorStatusClasses(
                          selectedVendor.status,
                        )}`}
                      >
                        {selectedVendor.status}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                      {selectedVendor.vendorName} &middot;{" "}
                      {selectedVendor.email}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-[var(--dash-surface)] text-[12px] font-medium text-[var(--dash-ink-secondary)]">
                  <span className="hidden sm:inline">
                    {vendorDropdownOpen ? "Done" : "Change"}
                  </span>
                  <ChevronDownIcon
                    className={`size-4 shrink-0 transition-transform duration-150 ${
                      vendorDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>
            )}

            {(!selectedVendor || vendorDropdownOpen) && (
              <div className="rounded-[12px] bg-[var(--dash-surface-subtle)]/50 p-3 space-y-2.5">
                <div className="relative">
                  <FloatingLabelInput
                    id="vendor-search-input"
                    type="text"
                    value={vendorSearch}
                    onChange={(e) => setVendorSearch(e.target.value)}
                    placeholder="Search by store name, owner, or email"
                    icon={<SearchIcon strokeWidth={1.75} />}
                    className="pr-10 text-[16px] sm:text-sm"
                  />
                  {vendorSearch && (
                    <button
                      type="button"
                      aria-label="Clear vendor search"
                      onClick={() => setVendorSearch("")}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink)] cursor-pointer rounded-[8px]"
                    >
                      <XIcon className="size-4" />
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-[var(--dash-border)] rounded-[10px] bg-[var(--dash-surface)]">
                  {filteredVendors.length === 0 ? (
                    <p className="py-5 px-3 text-center text-[13px] text-[var(--dash-ink-tertiary)]">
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
                          className={`w-full min-h-[44px] px-3 py-2.5 text-left flex items-center justify-between gap-2.5 transition-[background-color] duration-150 cursor-pointer ${
                            isSelected
                              ? "bg-[var(--dash-brand-soft)]"
                              : "hover:bg-[var(--dash-surface-subtle)]"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                              {vendor.storeName}
                            </p>
                            <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                              {vendor.email}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${getVendorStatusClasses(
                                vendor.status,
                              )}`}
                            >
                              {vendor.status}
                            </span>
                            {isSelected && (
                              <CheckIcon
                                className="size-4 text-[var(--dash-brand)] shrink-0"
                                strokeWidth={2.2}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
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

        {/* Quota Exceeded Inline Alert */}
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
              <strong className="font-semibold">Quota limit exceeded:</strong>{" "}
              This dispatch targets{" "}
              <span className="font-semibold tabular-nums">
                {recipientCount}
              </span>{" "}
              recipient(s), but only{" "}
              <span className="font-semibold tabular-nums">
                {dailyUsage.nonCriticalRemaining}
              </span>{" "}
              non-critical email(s) remain today ({dailyUsage.p0Reserve}/day is
              strictly reserved for P0 Auth &amp; Security).
            </div>
          </div>
        )}

        {/* Subject */}
        <div>
          <FloatingLabelInput
            id="notice-subject"
            type="text"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setConfirmOpen(false);
            }}
            maxLength={140}
            required
            placeholder="Subject"
            className="text-[16px] sm:text-sm"
          />
          <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[11.5px] text-[var(--dash-ink-tertiary)]">
            <span className="truncate">
              e.g., Important update regarding your Riff storefront
            </span>
            <span className="tabular-nums shrink-0">
              {subject.trim().length} / 140
            </span>
          </div>
        </div>

        {/* Message Body */}
        <div>
          <FloatingLabelTextarea
            id="notice-body"
            rows={5}
            value={messageBody}
            onChange={(e) => {
              setMessageBody(e.target.value);
              setConfirmOpen(false);
            }}
            maxLength={4000}
            required
            placeholder="Message Body"
            className="text-[16px] sm:text-sm leading-[1.55]"
          />
          <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[11.5px] text-[var(--dash-ink-tertiary)]">
            <span className="truncate">
              Clear, concise notice for the vendor(s)
            </span>
            <span className="tabular-nums shrink-0">
              {messageBody.trim().length} / 4000
            </span>
          </div>
        </div>

        {/* Progressive Disclosure: Optional CTA */}
        <div>
          {!ctaExpanded ? (
            <button
              type="button"
              onClick={() => setCtaExpanded(true)}
              className="min-h-[44px] px-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-dashed border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] inline-flex items-center gap-2 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
            >
              <PlusIcon className="size-4 shrink-0" strokeWidth={1.75} />
              <span>Add optional CTA button</span>
            </button>
          ) : (
            <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--dash-ink)]">
                  <LinkIcon
                    className="size-4 text-[var(--dash-ink-tertiary)] shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>Optional CTA button</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCtaLabel("");
                    setCtaUrl("");
                    setCtaExpanded(false);
                  }}
                  className="min-h-[36px] px-2.5 rounded-[8px] text-[12px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] transition-[background-color,color] duration-150 cursor-pointer"
                >
                  Remove
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FloatingLabelInput
                  id="notice-cta-label"
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  maxLength={60}
                  placeholder="CTA Label (e.g., Open Dashboard)"
                  className="text-[16px] sm:text-sm"
                />
                <FloatingLabelInput
                  id="notice-cta-url"
                  type="url"
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  placeholder="CTA URL (https://...)"
                  className="text-[16px] sm:text-sm"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Dispatch Summary & Live Preview */}
      <aside className="lg:col-span-4 lg:sticky lg:top-4 dash-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="dash-overline">Dispatch Summary</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]">
            P2_NORMAL
          </span>
        </div>

        <dl className="divide-y divide-[var(--dash-border)] text-[13px]">
          <div className="py-2.5 flex items-center justify-between gap-3">
            <dt className="text-[var(--dash-ink-tertiary)]">Audience</dt>
            <dd className="font-medium text-[var(--dash-ink)] truncate text-right max-w-[60%]">
              {audienceLabel}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-3">
            <dt className="text-[var(--dash-ink-tertiary)]">Recipients</dt>
            <dd className="font-semibold text-[var(--dash-ink)] tabular-nums">
              {recipientCount}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-3">
            <dt className="text-[var(--dash-ink-tertiary)]">
              Remaining after send
            </dt>
            <dd
              className={`font-semibold tabular-nums ${
                exceedsQuota
                  ? "text-[var(--dash-danger)]"
                  : "text-[var(--dash-ink)]"
              }`}
            >
              {remainingAfterSend}
            </dd>
          </div>
        </dl>

        {/* Compact Live Email Preview */}
        <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] p-3.5 space-y-2">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-muted)]">
            Email Preview
          </span>
          <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
            To:{" "}
            <span className="text-[var(--dash-ink-secondary)]">
              {previewRecipientLine}
            </span>
          </p>
          <p
            className={`text-[13px] font-semibold leading-[1.35] break-words ${
              subject.trim()
                ? "text-[var(--dash-ink)]"
                : "text-[var(--dash-ink-muted)] font-normal italic"
            }`}
          >
            {subject.trim() || "No subject yet"}
          </p>
          <p
            className={`text-[12px] leading-[1.45] line-clamp-3 whitespace-pre-line break-words ${
              messageBody.trim()
                ? "text-[var(--dash-ink-secondary)]"
                : "text-[var(--dash-ink-muted)] italic"
            }`}
          >
            {messageBody.trim() || "Start typing your message..."}
          </p>
          {ctaLabel.trim() && (
            <div className="pt-1">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--dash-brand)] text-white text-[11px] font-medium max-w-full truncate">
                {ctaLabel.trim()}
              </span>
            </div>
          )}
        </div>

        {/* Multi-Recipient Confirmation Prompt */}
        {confirmOpen && mode === "SEGMENT" && recipientCount > 1 ? (
          <div className="p-3.5 rounded-[12px] bg-[var(--dash-warning-soft)] border border-[var(--dash-brand-border)] space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangleIcon
                className="size-4 text-[var(--dash-warning)] shrink-0 mt-0.5"
                strokeWidth={2}
              />
              <div className="text-[12.5px] text-[var(--dash-ink)] leading-[1.45] min-w-0">
                <p className="font-semibold">
                  Confirm broadcast to{" "}
                  <span className="tabular-nums">{recipientCount}</span> vendors
                </p>
                <p className="text-[var(--dash-ink-secondary)] mt-0.5 break-words">
                  Subject: &ldquo;{subject.trim()}&rdquo; &middot; Remaining
                  quota after send:{" "}
                  <strong className="tabular-nums">{remainingAfterSend}</strong>
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={executeSendNotice}
                disabled={isSending}
                className="dash-btn-primary min-h-[44px] w-full px-4 inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span className="tabular-nums">
                  {isSending
                    ? "Sending Broadcast..."
                    : `Confirm & Send to ${recipientCount}`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={isSending}
                className="dash-btn-secondary min-h-[44px] w-full px-4 inline-flex items-center justify-center"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="submit"
              disabled={isSending || recipientCount === 0 || exceedsQuota}
              className="dash-btn-primary min-h-[44px] w-full px-5 inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span className="tabular-nums">
                {isSending
                  ? "Sending..."
                  : mode === "SEGMENT" && recipientCount > 1
                    ? `Review & Send (${recipientCount})`
                    : "Send Notice"}
              </span>
            </button>

            {recipientCount === 0 && (
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] text-center">
                Select at least one recipient to send this notice.
              </p>
            )}
            {exceedsQuota && (
              <p className="text-[11.5px] text-[var(--dash-danger)] text-center">
                Target exceeds remaining non-critical quota.
              </p>
            )}
          </div>
        )}
      </aside>
    </form>
  );
}
