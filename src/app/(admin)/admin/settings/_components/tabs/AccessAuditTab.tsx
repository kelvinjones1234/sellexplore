"use client";

import React, { useState } from "react";
import { useToast } from "@/src/context/toast-context";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  FileTextIcon,
  Loader2Icon,
  RefreshCwIcon,
  SearchIcon,
  UsersIcon,
} from "@/src/components/icons";
import { getAuditLogsAction, updateAdminRoleAction } from "../../actions";
import type { AdminActor } from "@/src/lib/auth";
import type { SettingsSection } from "@/src/lib/platform-settings-shared";
import type { SettingsAuditLogPage } from "@/src/lib/admin/platform-settings.service";
import type { AssignableRole } from "@/src/lib/validations/admin-settings";
import type { AdminRosterMember } from "../AdminSettingsShell";
import { DangerConfirmModal } from "../DangerConfirmModal";
import { SettingsCard } from "../SettingsCard";

export interface AccessAuditTabProps {
  actor: AdminActor;
  roster: AdminRosterMember[];
  auditLogs: SettingsAuditLogPage;
  onRosterChange: (next: AdminRosterMember[]) => void;
  onAuditLogsChange: (next: SettingsAuditLogPage) => void;
}

interface PendingRoleChange {
  member: AdminRosterMember;
  nextRole: AssignableRole;
}

const ROLE_OPTIONS: { value: AssignableRole; label: string }[] = [
  { value: "SUPER_ADMIN", label: "Super Admin" },
  { value: "MODERATOR", label: "Moderator" },
  { value: "SELLER", label: "Seller (Demote)" },
  { value: "USER", label: "User (Revoke)" },
];

const SECTION_FILTERS: { value: SettingsSection | null; label: string }[] = [
  { value: null, label: "All" },
  { value: "general", label: "General" },
  { value: "announcements", label: "Banner" },
  { value: "kill_switches", label: "Kill Switches" },
  { value: "payments", label: "Payments" },
  { value: "plans", label: "Plans" },
  { value: "explore_wholesale", label: "Explore" },
  { value: "moderation", label: "Moderation" },
  { value: "admin_roles", label: "Access" },
];

const SECTION_LABEL_MAP: Record<SettingsSection, string> = {
  general: "General",
  announcements: "Announcement Bar",
  kill_switches: "Kill Switches",
  payments: "Payments",
  plans: "Plans",
  explore_wholesale: "Explore",
  moderation: "Moderation",
  admin_roles: "Access",
};

function formatUtcTimestamp(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function formatFieldKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

function formatDiffValue(value: unknown): string {
  if (value === null || value === undefined) return "None";
  if (typeof value === "boolean") return value ? "Enabled" : "Disabled";
  if (typeof value === "number") return value.toLocaleString("en-US");
  if (Array.isArray(value)) {
    if (value.length === 0) return "Empty (0)";
    const summarize = (entry: unknown): string => {
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const obj = entry as Record<string, unknown>;
        if (typeof obj.text === "string") {
          return obj.isActive === false
            ? `${obj.text} (paused)`
            : obj.text;
        }
        return JSON.stringify(obj);
      }
      return String(entry);
    };
    return value.length <= 4
      ? value.map(summarize).join(", ")
      : `${value.slice(0, 3).map(summarize).join(", ")} +${value.length - 3} more`;
  }
  if (typeof value === "string") return value === "" ? "Empty" : value;
  return String(value);
}

function getInitials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

function getActionPillClasses(action: string): string {
  const upper = action.toUpperCase();
  if (upper.includes("KILL_SWITCH")) {
    return "bg-[var(--dash-danger)] text-white border-transparent";
  }
  if (upper.includes("ROLE")) {
    return "bg-[var(--dash-ink)] text-white border-transparent";
  }
  return "bg-[var(--dash-brand)] text-white border-transparent";
}

function RoleBadge({ role }: { role: AssignableRole }) {
  const styles: Record<AssignableRole, string> = {
    SUPER_ADMIN:
      "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]",
    MODERATOR:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] border-[var(--dash-border-strong)]",
    SELLER:
      "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)]",
    USER:
      "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${styles[role]}`}
    >
      {role.replace("_", " ")}
    </span>
  );
}

export function AccessAuditTab({
  actor,
  roster,
  auditLogs,
  onRosterChange,
  onAuditLogsChange,
}: AccessAuditTabProps) {
  const { showToast } = useToast();
  const [pendingRole, setPendingRole] = useState<PendingRoleChange | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  const [sectionFilter, setSectionFilter] = useState<SettingsSection | null>(null);
  const [searchDraft, setSearchDraft] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [expandedDiffIds, setExpandedDiffIds] = useState<Record<string, boolean>>({});

  const superAdminCount = roster.filter((m) => m.role === "SUPER_ADMIN").length;
  const moderatorCount = roster.filter((m) => m.role === "MODERATOR").length;

  const fetchLogs = async (
    page: number,
    section: SettingsSection | null,
    q: string,
  ) => {
    setIsLoadingLogs(true);
    try {
      const res = await getAuditLogsAction({
        page,
        pageSize: auditLogs.pagination.pageSize || 20,
        section,
        q: q.trim() || null,
      });
      if (!res.ok) {
        showToast("Could not load audit logs", res.error, "error");
        return;
      }
      onAuditLogsChange(res.data);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleConfirmRoleChange = async (payload: {
    reason: string;
    confirmationText: string;
  }) => {
    if (!pendingRole) return;
    setIsUpdatingRole(true);
    setModalError(null);
    try {
      const res = await updateAdminRoleAction({
        targetUserId: pendingRole.member.id,
        role: pendingRole.nextRole,
        reason: payload.reason,
        confirmationText: payload.confirmationText,
      });

      if (!res.ok) {
        setModalError(res.error);
        return;
      }

      const updatedUser = res.data.user;
      onRosterChange(
        roster.map((m) =>
          m.id === updatedUser.id ? { ...m, role: updatedUser.role } : m,
        ),
      );
      setPendingRole(null);
      showToast(
        "Role updated",
        `${updatedUser.name} updated to ${updatedUser.role.replace("_", " ")}.`,
        "success",
      );
      void fetchLogs(1, sectionFilter, activeQuery);
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleSectionSelect = (nextSection: SettingsSection | null) => {
    setSectionFilter(nextSection);
    void fetchLogs(1, nextSection, activeQuery);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setActiveQuery(searchDraft);
    void fetchLogs(1, sectionFilter, searchDraft);
  };

  const toggleDiff = (id: string) => {
    setExpandedDiffIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      <SettingsCard
        icon={<UsersIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Admin Roster"
        description="Manage privileged console accounts. Role changes require an audit reason and CONFIRM."
        action={
          <span className="inline-flex items-center rounded-full px-3 py-1 text-[11.5px] font-medium bg-[var(--color-warm-sand)] text-[var(--color-hero-dark-orange)] tabular-nums">
            {superAdminCount} Super · {moderatorCount} Mod
          </span>
        }
      >
        {roster.length === 0 ? (
          <p className="dash-body-sm">No admin accounts found.</p>
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {roster.map((member) => {
              const isSelf = member.id === actor.id;
              const isLastSuperAdmin =
                member.role === "SUPER_ADMIN" && superAdminCount <= 1;
              const isSelectDisabled = isSelf || isLastSuperAdmin || isUpdatingRole;
              const initials = getInitials(member.name, member.email);

              return (
                <div
                  key={member.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-9 h-9 rounded-full text-[12px] font-semibold inline-flex items-center justify-center shrink-0 ${
                        member.role === "SUPER_ADMIN"
                          ? "bg-[var(--color-terracotta-blush)] text-[var(--color-hero-dark-orange)]"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)]"
                      }`}
                    >
                      {initials}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="dash-item-title truncate">{member.name}</p>
                        <RoleBadge role={member.role} />
                        {isSelf && (
                          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)]">
                            You
                          </span>
                        )}
                      </div>
                      <p className="dash-body-sm truncate">
                        {member.email} ·{" "}
                        <span className="tabular-nums">
                          Joined {member.createdAt.slice(0, 10)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1 shrink-0 w-full sm:w-[196px]">
                    <div className="w-full">
                      <FloatingLabelSelect
                        id={`role-${member.id}`}
                        name={`role-${member.id}`}
                        placeholder="Console Role"
                        value={member.role}
                        disabled={isSelectDisabled}
                        options={ROLE_OPTIONS}
                        onChange={(val) => {
                          const nextRole = val as AssignableRole;
                          if (nextRole !== member.role) {
                            setModalError(null);
                            setPendingRole({ member, nextRole });
                          }
                        }}
                      />
                    </div>
                    {isSelf && (
                      <span className="dash-caption">Self-demotion disabled</span>
                    )}
                    {!isSelf && isLastSuperAdmin && (
                      <span className="dash-caption">Last Super Admin</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SettingsCard>

      <SettingsCard
        icon={<FileTextIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Immutable Audit Log"
        description="Every settings update records actor, reason, and changed fields."
        action={
          <button
            type="button"
            onClick={() =>
              void fetchLogs(
                auditLogs.pagination.page,
                sectionFilter,
                activeQuery,
              )
            }
            disabled={isLoadingLogs}
            className="dash-btn-secondary min-h-[44px] px-3.5 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCwIcon
              className={`w-3.5 h-3.5 ${isLoadingLogs ? "animate-spin" : ""}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        }
        footer={
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="dash-caption tabular-nums">
              Page {auditLogs.pagination.page} of {auditLogs.pagination.totalPages} ·{" "}
              {auditLogs.pagination.total.toLocaleString("en-US")} entries
            </p>
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
              <button
                type="button"
                disabled={isLoadingLogs || auditLogs.pagination.page <= 1}
                onClick={() =>
                  void fetchLogs(
                    auditLogs.pagination.page - 1,
                    sectionFilter,
                    activeQuery,
                  )
                }
                className="dash-btn-secondary min-h-[44px] px-4 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={
                  isLoadingLogs ||
                  auditLogs.pagination.page >= auditLogs.pagination.totalPages
                }
                onClick={() =>
                  void fetchLogs(
                    auditLogs.pagination.page + 1,
                    sectionFilter,
                    activeQuery,
                  )
                }
                className="dash-btn-secondary min-h-[44px] px-4 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div
            role="group"
            aria-label="Filter audit logs by section"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory"
          >
            {SECTION_FILTERS.map((filter) => {
              const active = sectionFilter === filter.value;
              return (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => handleSectionSelect(filter.value)}
                  className={`min-h-[44px] shrink-0 snap-start px-4 rounded-full text-[12px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                    active
                      ? "bg-[var(--color-hero-dark-orange)] text-white"
                      : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:bg-[var(--color-warm-sand)] hover:text-[var(--color-hero-dark-orange)]"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col sm:flex-row sm:items-start gap-2"
          >
            <div className="flex-1 min-w-0">
              <FloatingLabelInput
                id="audit-log-search"
                type="search"
                icon={<SearchIcon strokeWidth={1.75} />}
                placeholder="Search actor email, action, or reason"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                className="text-[16px] sm:text-[14px]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={isLoadingLogs}
                className="dash-btn-secondary h-12 min-h-[44px] px-4 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5"
              >
                {isLoadingLogs && (
                  <Loader2Icon
                    className="w-3.5 h-3.5 animate-spin"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                <span>Search</span>
              </button>

              {activeQuery !== "" && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft("");
                    setActiveQuery("");
                    void fetchLogs(1, sectionFilter, "");
                  }}
                  className="dash-btn-secondary h-12 min-h-[44px] px-3.5 shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          </form>

          {auditLogs.items.length === 0 ? (
            <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] p-6 text-center">
              <p className="dash-item-title">No audit entries match this filter</p>
              <p className="dash-body-sm mt-1">
                Settings mutations will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--dash-border)]">
              {auditLogs.items.map((item) => {
                const diffKeys = Array.from(
                  new Set([
                    ...Object.keys(item.beforeState ?? {}),
                    ...Object.keys(item.afterState ?? {}),
                  ]),
                );
                const hasDiff = diffKeys.length > 0;
                const isExpanded = Boolean(expandedDiffIds[item.id]);

                return (
                  <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-medium border ${getActionPillClasses(
                              item.action,
                            )}`}
                          >
                            {item.action}
                          </span>
                          {item.section && (
                            <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-[var(--color-warm-sand)] text-[var(--color-hero-dark-orange)]">
                              {SECTION_LABEL_MAP[item.section] ?? item.section}
                            </span>
                          )}
                          <span className="text-[12px] font-medium text-[var(--dash-ink-tertiary)] tabular-nums">
                            {formatUtcTimestamp(item.createdAt)}
                          </span>
                        </div>

                        <p className="dash-body-sm truncate">
                          By{" "}
                          <span className="font-medium text-[var(--dash-ink)]">
                            {item.actorEmail ?? "Unknown"}
                          </span>
                        </p>

                        {item.reason && (
                          <p className="text-[13px] text-[var(--dash-ink-secondary)]">
                            Reason: {item.reason}
                          </p>
                        )}
                      </div>

                      {hasDiff && (
                        <button
                          type="button"
                          onClick={() => toggleDiff(item.id)}
                          aria-expanded={isExpanded}
                          className="dash-btn-secondary min-h-[44px] px-3.5 shrink-0 inline-flex items-center justify-center gap-1.5 self-start"
                        >
                          <span>
                            {isExpanded ? "Hide diff" : `View diff (${diffKeys.length})`}
                          </span>
                          <ChevronDownIcon
                            className={`w-3.5 h-3.5 transition-transform duration-150 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>

                    {hasDiff && isExpanded && (
                      <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] p-3.5 divide-y divide-[var(--dash-border)]">
                        {diffKeys.map((key) => {
                          const beforeVal = item.beforeState?.[key];
                          const afterVal = item.afterState?.[key];
                          return (
                            <div
                              key={key}
                              className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-[12px]"
                            >
                              <span className="font-medium text-[var(--dash-ink)] shrink-0">
                                {formatFieldKey(key)}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0 tabular-nums">
                                <span className="inline-flex items-center rounded-[6px] bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)] px-2 py-0.5 break-all">
                                  {formatDiffValue(beforeVal)}
                                </span>
                                <ArrowRightIcon
                                  className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span className="inline-flex items-center rounded-[6px] bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)] px-2 py-0.5 break-all">
                                  {formatDiffValue(afterVal)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SettingsCard>

      <DangerConfirmModal
        open={pendingRole !== null}
        title={
          pendingRole
            ? `Change ${pendingRole.member.name}'s role to ${pendingRole.nextRole.replace("_", " ")}?`
            : ""
        }
        description={
          pendingRole
            ? `Updates ${pendingRole.member.email} from ${pendingRole.member.role.replace("_", " ")} to ${pendingRole.nextRole.replace("_", " ")} and invalidates their auth cache immediately.`
            : ""
        }
        confirmLabel="Update role"
        isSubmitting={isUpdatingRole}
        error={modalError}
        onCancel={() => {
          if (!isUpdatingRole) {
            setPendingRole(null);
            setModalError(null);
          }
        }}
        onConfirm={handleConfirmRoleChange}
      />
    </div>
  );
}

export default AccessAuditTab;
