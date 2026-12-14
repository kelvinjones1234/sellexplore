"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useToast } from "@/src/context/toast-context";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import PageLoader from "@/src/components/page-loader";
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  EyeIcon,
  SearchIcon,
  ShieldIcon,
  XIcon,
} from "@/src/components/icons";
import type {
  AdminAuditFilterOptions,
  AdminAuditLogDTO,
  QueryAdminAuditLogsResult,
} from "@/src/lib/admin/audit";

const subscribeHydration = () => () => {};

interface InitialFilterValues {
  action: string;
  targetType: string;
  actor: string;
  from: string;
  to: string;
  page: number;
}

interface AuditLogsClientProps {
  initialData: QueryAdminAuditLogsResult;
  initialFilters: AdminAuditFilterOptions;
  initialQuery: InitialFilterValues;
}

function getActionBadgeClasses(action: string): string {
  const upper = action.toUpperCase();
  if (
    upper.includes("UNSUSPENDED") ||
    upper.includes("RELISTED") ||
    upper.includes("RESTORED") ||
    upper.includes("SYNCED") ||
    upper.includes("EXTENDED") ||
    upper.includes("ADDED") ||
    (upper.includes("VERIFIED") && !upper.includes("UNVERIFIED")) ||
    (upper.includes("FEATURED") && !upper.includes("UNFEATURED")) ||
    upper.includes("CREATED")
  ) {
    return "text-[var(--dash-success)] border-[var(--dash-success-border)]";
  }
  if (
    upper.includes("SUSPENDED") ||
    upper.includes("UNLISTED") ||
    upper.includes("UNFEATURED") ||
    upper.includes("UNVERIFIED") ||
    upper.includes("REVOKED") ||
    upper.includes("REMOVED") ||
    upper.includes("DELETED")
  ) {
    return "text-[var(--dash-danger)] border-[var(--dash-danger-border)]";
  }
  if (
    upper.includes("ROLE") ||
    upper.includes("SETTINGS") ||
    upper.includes("REORDERED") ||
    upper.includes("OVERRIDDEN") ||
    upper.includes("STATUS_CHANGED") ||
    upper.includes("UPDATED")
  ) {
    return "text-[var(--dash-brand)] border-[var(--dash-brand-border)]";
  }
  return "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]";
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function buildSearchString(query: InitialFilterValues): string {
  const params = new URLSearchParams();
  if (query.action) params.set("action", query.action);
  if (query.targetType) params.set("targetType", query.targetType);
  if (query.actor) params.set("actor", query.actor);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.page > 1) params.set("page", String(query.page));
  return params.toString();
}

export default function AuditLogsClient({
  initialData,
  initialFilters,
  initialQuery,
}: AuditLogsClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const [data, setData] = useState<QueryAdminAuditLogsResult>(initialData);
  const [filterOptions, setFilterOptions] =
    useState<AdminAuditFilterOptions>(initialFilters);

  const [query, setQuery] = useState<InitialFilterValues>(initialQuery);
  const [actorInput, setActorInput] = useState(initialQuery.actor);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AdminAuditLogDTO | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const isFirstRenderRef = useRef(true);

  const fetchLogs = useCallback(
    async (nextQuery: InitialFilterValues, syncUrl = true) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      const qs = buildSearchString(nextQuery);
      if (syncUrl) {
        router.replace(qs ? `/admin/audit-logs?${qs}` : "/admin/audit-logs", {
          scroll: false,
        });
      }

      try {
        const res = await fetch(
          qs ? `/api/admin/audit-logs?${qs}` : "/api/admin/audit-logs",
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          },
        );

        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "Failed to load audit logs.");
        }

        const payload = (await res.json()) as QueryAdminAuditLogsResult & {
          filters?: AdminAuditFilterOptions;
        };

        setData({
          items: payload.items,
          pagination: payload.pagination,
        });
        if (payload.filters) {
          setFilterOptions(payload.filters);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to load audit logs.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [router],
  );

  // Debounce actor search input changes into query.actor
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      const trimmed = actorInput.trim();
      setQuery((prev) => {
        if (prev.actor === trimmed) return prev;
        const next: InitialFilterValues = { ...prev, actor: trimmed, page: 1 };
        void fetchLogs(next);
        return next;
      });
    }, 320);

    return () => window.clearTimeout(timer);
  }, [actorInput, fetchLogs]);

  // Modal Escape + body scroll lock
  useEffect(() => {
    if (!selectedLog) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedLog(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedLog]);

  const applyPatch = (patch: Partial<InitialFilterValues>) => {
    const next: InitialFilterValues = {
      ...query,
      ...patch,
      page: patch.page ?? 1,
    };
    setQuery(next);
    void fetchLogs(next);
  };

  const resetFilters = () => {
    const cleared: InitialFilterValues = {
      action: "",
      targetType: "",
      actor: "",
      from: "",
      to: "",
      page: 1,
    };
    setActorInput("");
    setQuery(cleared);
    void fetchLogs(cleared);
  };

  const hasActiveFilters = Boolean(
    query.action || query.targetType || query.actor || query.from || query.to,
  );

  const actionSelectOptions = useMemo(
    () => [
      { value: "", label: "All actions" },
      ...filterOptions.actions.map((a) => ({ value: a, label: a })),
    ],
    [filterOptions.actions],
  );

  const targetSelectOptions = useMemo(
    () => [
      { value: "", label: "All targets" },
      ...filterOptions.targetTypes.map((t) => ({ value: t, label: t })),
    ],
    [filterOptions.targetTypes],
  );

  const handleCopyMetadata = async (entry: AdminAuditLogDTO) => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(entry.metadata, null, 2),
      );
      setCopiedId(entry.id);
      showToast(
        "Metadata copied",
        "Audit log metadata copied to clipboard.",
        "success",
      );
      window.setTimeout(() => {
        setCopiedId((current) => (current === entry.id ? null : current));
      }, 1800);
    } catch {
      showToast(
        "Copy failed",
        "Could not copy metadata to clipboard.",
        "error",
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="dash-card p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <FloatingLabelInput
              name="actor"
              value={actorInput}
              onChange={(e) => setActorInput(e.target.value)}
              placeholder="Actor name, email, or ID"
              icon={<SearchIcon strokeWidth={1.6} />}
            />
          </div>

          <FloatingLabelSelect
            name="action"
            value={query.action}
            onChange={(val) => applyPatch({ action: String(val), page: 1 })}
            placeholder="Action"
            options={actionSelectOptions}
          />

          <FloatingLabelSelect
            name="targetType"
            value={query.targetType}
            onChange={(val) =>
              applyPatch({ targetType: String(val), page: 1 })
            }
            placeholder="Target Type"
            options={targetSelectOptions}
          />

          <FloatingLabelInput
            type="date"
            name="from"
            value={query.from}
            onChange={(e) => applyPatch({ from: e.target.value, page: 1 })}
            placeholder="From date"
          />

          <FloatingLabelInput
            type="date"
            name="to"
            value={query.to}
            onChange={(e) => applyPatch({ to: e.target.value, page: 1 })}
            placeholder="To date"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="dash-caption tabular-nums">
            {data.pagination.total}{" "}
            {data.pagination.total === 1 ? "audit event" : "audit events"}
            {hasActiveFilters ? " matching filters" : " recorded"}
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="dash-btn-secondary h-8 px-3 text-[12px]"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="dash-card p-4 border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--dash-danger)]">
            <AlertCircleIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchLogs(query, false)}
            className="dash-btn-secondary h-8 px-3 text-[12px] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading / Empty / Data Views */}
      {isLoading ? (
        <div className="dash-card overflow-hidden">
          <PageLoader
            message="Loading audit trail..."
            className="min-h-[280px] bg-transparent"
          />
        </div>
      ) : data.items.length === 0 ? (
        <div className="dash-card p-8 sm:p-10 text-center">
          <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
            <ShieldIcon className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <p className="dash-item-title">No audit events found</p>
          <p className="dash-body-sm mt-1">
            {hasActiveFilters
              ? "Try adjusting your action, actor, or date range filters."
              : "Admin sign-ins and privileged mutations will appear here automatically."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="dash-btn-secondary mt-4 h-9 px-4 text-[12.5px]"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block dash-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                  <tr>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Timestamp
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Actor
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Action
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Target
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      IP Address
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Payload
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {data.items.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                    >
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span
                          title={item.createdAt}
                          className="font-mono text-[12px] text-[var(--dash-ink-secondary)] tabular-nums"
                        >
                          {formatTimestamp(item.createdAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top min-w-[180px]">
                        <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                          {item.actor.name}
                        </p>
                        <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                          {item.actor.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-medium ${getActionBadgeClasses(
                            item.action,
                          )}`}
                        >
                          {item.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] font-mono text-[11px] font-medium">
                            {item.targetType}
                          </span>
                          {item.targetId && (
                            <span
                              title={item.targetId}
                              className="font-mono text-[12px] text-[var(--dash-ink-tertiary)] truncate max-w-[150px]"
                            >
                              {item.targetId}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span className="font-mono text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                          {item.ipAddress || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(item)}
                          className="dash-btn-secondary inline-flex items-center gap-1.5 h-8 px-3 text-[12px]"
                        >
                          <EyeIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-2.5">
            {data.items.map((item) => (
              <div key={item.id} className="dash-card p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-medium ${getActionBadgeClasses(
                      item.action,
                    )}`}
                  >
                    {item.action}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                    {formatTimestamp(item.createdAt)}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                    {item.actor.name}
                  </p>
                  <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                    {item.actor.email}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--dash-border)]">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] font-mono text-[11px] font-medium shrink-0">
                      {item.targetType}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--dash-ink-tertiary)] truncate tabular-nums">
                      {item.ipAddress || item.targetId || "—"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedLog(item)}
                    className="dash-btn-secondary inline-flex items-center gap-1.5 h-9 px-3 text-[12px] shrink-0"
                  >
                    <EyeIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="dash-card px-4 py-3 flex items-center justify-between gap-3">
            <p className="dash-caption tabular-nums">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.pagination.page <= 1 || isLoading}
                onClick={() =>
                  applyPatch({ page: Math.max(1, data.pagination.page - 1) })
                }
                className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12.5px] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ChevronLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Previous</span>
              </button>

              <button
                type="button"
                disabled={
                  data.pagination.page >= data.pagination.totalPages ||
                  isLoading
                }
                onClick={() =>
                  applyPatch({
                    page: Math.min(
                      data.pagination.totalPages,
                      data.pagination.page + 1,
                    ),
                  })
                }
                className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12.5px] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Metadata Inspector Modal */}
      {isHydrated &&
        selectedLog &&
        createPortal(
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4">
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
              onClick={() => setSelectedLog(null)}
            />

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="audit-modal-title"
              className="relative z-10 w-full max-w-2xl max-h-[90dvh] flex flex-col bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] shadow-[var(--shadow-lg)] overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                  <span
                    id="audit-modal-title"
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-medium ${getActionBadgeClasses(
                      selectedLog.action,
                    )}`}
                  >
                    {selectedLog.action}
                  </span>
                  <span className="font-mono text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                    {formatTimestamp(selectedLog.createdAt)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  aria-label="Close audit log details"
                  className="inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-full text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                >
                  <XIcon className="w-5 h-5" strokeWidth={1.6} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
                    <p className="dash-overline mb-1">Actor</p>
                    <p className="font-medium text-[var(--dash-ink)] truncate">
                      {selectedLog.actor.name}
                    </p>
                    <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                      {selectedLog.actor.email}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--dash-ink-muted)] mt-1 break-all">
                      {selectedLog.actorId} · {selectedLog.actor.role}
                    </p>
                  </div>

                  <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
                    <p className="dash-overline mb-1">Target & Context</p>
                    <p className="font-mono text-[12px] font-medium text-[var(--dash-ink)]">
                      {selectedLog.targetType}
                      {selectedLog.targetId ? ` / ${selectedLog.targetId}` : ""}
                    </p>
                    <p className="font-mono text-[12px] text-[var(--dash-ink-tertiary)] mt-1 tabular-nums">
                      IP: {selectedLog.ipAddress || "—"}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--dash-ink-muted)] mt-0.5 break-all">
                      Log ID: {selectedLog.id}
                    </p>
                  </div>
                </div>

                {selectedLog.userAgent && (
                  <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
                    <p className="dash-overline mb-1">User Agent</p>
                    <p className="font-mono text-[11.5px] text-[var(--dash-ink-secondary)] break-all">
                      {selectedLog.userAgent}
                    </p>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <p className="dash-overline">Metadata JSON</p>
                    <button
                      type="button"
                      onClick={() => void handleCopyMetadata(selectedLog)}
                      className="dash-btn-secondary inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px]"
                    >
                      {copiedId === selectedLog.id ? (
                        <>
                          <CheckIcon
                            className="w-3 h-3 text-[var(--dash-success)]"
                            strokeWidth={2}
                          />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <CopyIcon className="w-3 h-3" strokeWidth={1.75} />
                          <span>Copy JSON</span>
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="p-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] font-mono text-[12px] leading-[1.55] text-[var(--dash-ink-secondary)] overflow-x-auto max-h-[280px]">
                    {JSON.stringify(selectedLog.metadata, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
