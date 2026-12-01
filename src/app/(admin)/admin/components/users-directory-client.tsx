"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import PageLoader from "@/src/components/page-loader";
import {
  AlertCircleIcon,
  ArrowUpRightIcon,
  BadgeCheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  MoreHorizontalIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShieldIcon,
  StoreIcon,
  UsersIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type { ComputedStoreStatus } from "@/src/lib/admin/stores";
import type {
  AdminUserListItem,
  QueryAdminUsersResult,
} from "@/src/lib/admin/users";
import type { UserRole } from "@/src/lib/auth/roles";
import { getStoreUrl } from "@/src/lib/site";
import UpdateUserRoleModal from "./update-user-role-modal";

const subscribeHydration = () => () => {};

interface InitialUserQuery {
  q: string;
  role: string;
  hasStore: string;
  page: number;
}

interface UsersDirectoryClientProps {
  initialData: QueryAdminUsersResult;
  initialQuery: InitialUserQuery;
  currentActorId: string;
  canManageRoles: boolean;
}

const ROLE_OPTIONS = [
  { value: "all", label: "All roles" },
  { value: "seller", label: "Seller" },
  { value: "user", label: "Standard User" },
  { value: "moderator", label: "Moderator" },
  { value: "super_admin", label: "Super Admin" },
  { value: "admins", label: "All Admins" },
];

const STORE_FILTER_OPTIONS = [
  { value: "all", label: "All accounts" },
  { value: "with_store", label: "Has a store" },
  { value: "no_store", label: "No store" },
];

function getRoleBadgeMeta(role: UserRole): {
  label: string;
  classes: string;
  icon: "super" | "mod" | null;
} {
  switch (role) {
    case "SUPER_ADMIN":
      return {
        label: "Super Admin",
        classes: "bg-[var(--dash-brand)] text-white border-transparent",
        icon: "super",
      };
    case "MODERATOR":
      return {
        label: "Moderator",
        classes: "bg-[var(--dash-ink)] text-white border-transparent",
        icon: "mod",
      };
    case "SELLER":
      return {
        label: "Seller",
        classes:
          "bg-[var(--dash-surface)] text-[var(--dash-brand)] border-[var(--dash-brand)]",
        icon: null,
      };
    default:
      return {
        label: "User",
        classes:
          "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]",
        icon: null,
      };
  }
}

function getStoreStatusLabel(status: ComputedStoreStatus): {
  label: string;
  classes: string;
} {
  if (status === "suspended") {
    return {
      label: "Suspended",
      classes: "text-[var(--dash-danger)]",
    };
  }
  if (status === "maintenance") {
    return {
      label: "Maintenance",
      classes: "text-[var(--dash-ink-tertiary)]",
    };
  }
  return {
    label: "Live",
    classes: "text-[var(--dash-success)]",
  };
}

function getUserInitials(name: string, email: string): string {
  const cleaned = name.trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }
  return (email.trim()[0] || "U").toUpperCase();
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

function buildQueryString(q: InitialUserQuery): string {
  const params = new URLSearchParams();
  if (q.q) params.set("q", q.q);
  if (q.role && q.role !== "all") params.set("role", q.role);
  if (q.hasStore && q.hasStore !== "all") params.set("hasStore", q.hasStore);
  if (q.page > 1) params.set("page", String(q.page));
  return params.toString();
}

function RoleBadge({ role }: { role: UserRole }) {
  const meta = getRoleBadgeMeta(role);
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${meta.classes}`}
    >
      {meta.icon === "super" && (
        <ShieldCheckIcon className="w-3 h-3 shrink-0" strokeWidth={1.75} />
      )}
      {meta.icon === "mod" && (
        <ShieldIcon className="w-3 h-3 shrink-0" strokeWidth={1.75} />
      )}
      <span>{meta.label}</span>
    </span>
  );
}

export default function UsersDirectoryClient({
  initialData,
  initialQuery,
  currentActorId,
  canManageRoles,
}: UsersDirectoryClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const [data, setData] = useState<QueryAdminUsersResult>(initialData);
  const [query, setQuery] = useState<InitialUserQuery>(initialQuery);
  const [searchInput, setSearchInput] = useState(initialQuery.q);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<{
    user: AdminUserListItem;
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);
  const [roleTarget, setRoleTarget] = useState<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const isFirstRenderRef = useRef(true);

  const fetchUsers = useCallback(
    async (nextQuery: InitialUserQuery, syncUrl = true) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      const qs = buildQueryString(nextQuery);
      if (syncUrl) {
        router.replace(qs ? `/admin/users?${qs}` : "/admin/users", {
          scroll: false,
        });
      }

      try {
        const res = await fetch(
          qs ? `/api/admin/users?${qs}` : "/api/admin/users",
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
          throw new Error(payload?.error || "Failed to load users.");
        }
        const result = (await res.json()) as QueryAdminUsersResult;
        setData(result);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load users.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [router],
  );

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      setQuery((prev) => {
        if (prev.q === trimmed) return prev;
        const next: InitialUserQuery = { ...prev, q: trimmed, page: 1 };
        void fetchUsers(next);
        return next;
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, fetchUsers]);

  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("[data-user-action-menu]") ||
        target?.closest("[data-user-menu-trigger]")
      ) {
        return;
      }
      setOpenMenu(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    const handleReposition = () => {
      setOpenMenu(null);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [openMenu]);

  const toggleRowMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    user: AdminUserListItem,
  ) => {
    if (openMenu?.user.id === user.id) {
      setOpenMenu(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 188;
    const estimatedHeight = canManageRoles ? 156 : 112;
    const openUpward =
      window.innerHeight - rect.bottom < estimatedHeight + 12 &&
      rect.top > estimatedHeight + 12;

    const top = openUpward ? rect.top - 6 : rect.bottom + 6;
    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12),
    );

    setOpenMenu({ user, top, left, openUpward });
  };

  const applyPatch = (patch: Partial<InitialUserQuery>) => {
    const next: InitialUserQuery = {
      ...query,
      ...patch,
      page: patch.page ?? 1,
    };
    setQuery(next);
    void fetchUsers(next);
  };

  const resetFilters = () => {
    const cleared: InitialUserQuery = {
      q: "",
      role: "all",
      hasStore: "all",
      page: 1,
    };
    setSearchInput("");
    setQuery(cleared);
    void fetchUsers(cleared);
  };

  const hasActiveFilters = Boolean(
    query.q ||
      (query.role && query.role !== "all") ||
      (query.hasStore && query.hasStore !== "all"),
  );

  const summaryCards = [
    {
      key: "total",
      label: "Total Users",
      value: data.summary.total,
      subtitle: `${data.summary.withStore} with a store`,
      active: query.role === "all" && query.hasStore === "all",
      patch: { role: "all", hasStore: "all", page: 1 },
    },
    {
      key: "sellers",
      label: "Sellers",
      value: data.summary.sellers,
      subtitle: "Merchant role accounts",
      active: query.role === "seller" && query.hasStore === "all",
      patch: { role: "seller", hasStore: "all", page: 1 },
    },
    {
      key: "standardUsers",
      label: "Standard Users",
      value: data.summary.standardUsers,
      subtitle: "Buyer / non-seller accounts",
      active: query.role === "user" && query.hasStore === "all",
      patch: { role: "user", hasStore: "all", page: 1 },
    },
    {
      key: "admins",
      label: "Platform Admins",
      value: data.summary.moderators + data.summary.superAdmins,
      subtitle: `${data.summary.superAdmins} Super · ${data.summary.moderators} Mod`,
      active: query.role === "admins" && query.hasStore === "all",
      patch: { role: "admins", hasStore: "all", page: 1 },
    },
  ];

  return (
    <div className="space-y-4">
      {/* 4-Card Interactive Summary Strip */}
      <section
        aria-label="User account breakdown"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {summaryCards.map((card) => (
          <button
            key={card.key}
            type="button"
            aria-pressed={card.active}
            onClick={() => applyPatch(card.patch)}
            className={`dash-card p-3.5 sm:p-4 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
              card.active
                ? "bg-[var(--dash-ink)] border-[var(--dash-ink)]"
                : "hover:border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <p
              className={`dash-overline ${
                card.active ? "!text-[var(--color-cool-stone)]" : ""
              }`}
            >
              {card.label}
            </p>
            <p
              className={`dash-metric mt-1 ${
                card.active ? "!text-white" : ""
              }`}
            >
              {card.value}
            </p>
            <p
              className={`text-[11px] mt-1 truncate tabular-nums ${
                card.active
                  ? "text-[var(--dash-ink-muted)]"
                  : "text-[var(--dash-ink-tertiary)]"
              }`}
            >
              {card.subtitle}
            </p>
          </button>
        ))}
      </section>

      {/* Search & Filters */}
      <div className="dash-card p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <FloatingLabelInput
            name="q"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Name, email, phone, or store"
            icon={<SearchIcon strokeWidth={1.6} />}
          />

          <FloatingLabelSelect
            name="role"
            value={query.role}
            onChange={(val) => applyPatch({ role: String(val), page: 1 })}
            placeholder="Role"
            options={ROLE_OPTIONS}
          />

          <FloatingLabelSelect
            name="hasStore"
            value={query.hasStore}
            onChange={(val) => applyPatch({ hasStore: String(val), page: 1 })}
            placeholder="Storefront"
            options={STORE_FILTER_OPTIONS}
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="dash-caption tabular-nums">
            {data.pagination.total}{" "}
            {data.pagination.total === 1 ? "user" : "users"}
            {hasActiveFilters ? " matching filters" : " total"}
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

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="dash-card p-4 border-[var(--dash-danger)] bg-[var(--dash-surface)] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--dash-danger)]">
            <AlertCircleIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchUsers(query, false)}
            className="dash-btn-secondary h-8 px-3 text-[12px] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading / Empty / Data */}
      {isLoading ? (
        <div className="dash-card overflow-hidden">
          <PageLoader
            message="Loading users directory..."
            className="min-h-[280px] bg-transparent"
          />
        </div>
      ) : data.items.length === 0 ? (
        <div className="dash-card p-8 sm:p-10 text-center">
          <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
            <UsersIcon className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <p className="dash-item-title">No users found</p>
          <p className="dash-body-sm mt-1">
            {hasActiveFilters
              ? "Adjust your search or role and storefront filters."
              : "Registered accounts on SellExplore will appear here."}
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
          <div className="hidden lg:block dash-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                  <tr>
                    <th className="dash-overline px-4 py-3 font-medium">User</th>
                    <th className="dash-overline px-4 py-3 font-medium">Role</th>
                    <th className="dash-overline px-4 py-3 font-medium">Store</th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Contact
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Joined
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {data.items.map((user) => {
                    const isSelf = user.id === currentActorId;
                    const initials = getUserInitials(user.name, user.email);
                    const storeStatus = user.store
                      ? getStoreStatusLabel(user.store.status)
                      : null;

                    return (
                      <tr
                        key={user.id}
                        className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                      >
                        <td className="px-4 py-3 align-top min-w-[220px]">
                          <div className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className="w-8 h-8 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] flex items-center justify-center text-[11px] font-semibold text-[var(--dash-ink-secondary)] shrink-0 mt-0.5"
                            >
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <Link
                                  href={`/admin/users/${user.id}`}
                                  className="text-[13px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                                >
                                  {user.name}
                                </Link>
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)] shrink-0">
                                    You
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <RoleBadge role={user.role} />
                        </td>

                        <td className="px-4 py-3 align-top min-w-[190px]">
                          {user.store ? (
                            <div>
                              <div className="flex items-center gap-1">
                                <Link
                                  href={`/admin/stores/${user.store.id}`}
                                  className="text-[13px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                                >
                                  {user.store.storeName}
                                </Link>
                                {user.store.isVerified && (
                                  <span
                                    title="Verified store"
                                    className="inline-flex items-center text-[var(--dash-brand)] shrink-0"
                                  >
                                    <BadgeCheckIcon
                                      className="w-3.5 h-3.5"
                                      strokeWidth={1.75}
                                    />
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11.5px] mt-0.5">
                                <a
                                  href={getStoreUrl(user.store.slug)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 font-mono text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)]"
                                >
                                  <span>/{user.store.slug}</span>
                                  <ArrowUpRightIcon
                                    className="w-3 h-3"
                                    strokeWidth={1.75}
                                  />
                                </a>
                                {storeStatus && (
                                  <>
                                    <span className="text-[var(--dash-ink-muted)]">
                                      ·
                                    </span>
                                    <span
                                      className={`font-medium ${storeStatus.classes}`}
                                    >
                                      {storeStatus.label}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[12.5px] text-[var(--dash-ink-muted)]">
                              No store
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          {user.phone ? (
                            <span className="font-mono text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                              {user.phone}
                            </span>
                          ) : (
                            <span className="text-[12.5px] text-[var(--dash-ink-muted)]">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span className="font-mono text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                            {formatDate(user.createdAt)}
                          </span>
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            data-user-menu-trigger
                            aria-haspopup="menu"
                            aria-expanded={openMenu?.user.id === user.id}
                            aria-label={`Actions for ${user.name}`}
                            onClick={(e) => toggleRowMenu(e, user)}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                          >
                            <MoreHorizontalIcon
                              className="w-4 h-4"
                              strokeWidth={1.75}
                            />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / Tablet Card List */}
          <div className="lg:hidden space-y-2.5">
            {data.items.map((user) => {
              const isSelf = user.id === currentActorId;
              const initials = getUserInitials(user.name, user.email);
              const storeStatus = user.store
                ? getStoreStatusLabel(user.store.status)
                : null;

              return (
                <div key={user.id} className="dash-card p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-8 h-8 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] flex items-center justify-center text-[11px] font-semibold text-[var(--dash-ink-secondary)] shrink-0 mt-0.5"
                      >
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/admin/users/${user.id}`}
                            className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate"
                          >
                            {user.name}
                          </Link>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)] shrink-0">
                              You
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                          {user.email}
                        </p>
                      </div>
                    </div>

                    <RoleBadge role={user.role} />
                  </div>

                  <div className="text-[12px] text-[var(--dash-ink-tertiary)] space-y-1">
                    {user.store ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>Store:</span>
                        <Link
                          href={`/admin/stores/${user.store.id}`}
                          className="font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] transition-colors"
                        >
                          {user.store.storeName}
                        </Link>
                        {user.store.isVerified && (
                          <BadgeCheckIcon
                            className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0"
                            strokeWidth={1.75}
                          />
                        )}
                        <span className="font-mono text-[11px] text-[var(--dash-ink-muted)]">
                          /{user.store.slug}
                        </span>
                        {storeStatus && (
                          <span className={`font-medium ${storeStatus.classes}`}>
                            · {storeStatus.label}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-[var(--dash-ink-muted)]">
                        No linked storefront
                      </p>
                    )}

                    <div className="flex items-center gap-2 flex-wrap tabular-nums">
                      {user.phone && (
                        <>
                          <span className="font-mono text-[11.5px] text-[var(--dash-ink-secondary)]">
                            {user.phone}
                          </span>
                          <span>·</span>
                        </>
                      )}
                      <span>Joined {formatDate(user.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--dash-border)]">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="dash-btn-secondary inline-flex items-center h-9 px-3 text-[12px]"
                    >
                      View details
                    </Link>

                    {user.store && (
                      <Link
                        href={`/admin/stores/${user.store.id}`}
                        className="dash-btn-secondary inline-flex items-center h-9 px-3 text-[12px]"
                      >
                        View store
                      </Link>
                    )}

                    {canManageRoles && (
                      <button
                        type="button"
                        onClick={() =>
                          setRoleTarget({
                            id: user.id,
                            name: user.name,
                            email: user.email,
                            role: user.role,
                          })
                        }
                        className="dash-btn-secondary inline-flex items-center h-9 px-3 text-[12px] text-[var(--dash-brand)] border-[var(--dash-brand)] ml-auto"
                      >
                        Change role
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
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

      {/* Row Action Menu */}
      {isHydrated &&
        openMenu &&
        createPortal(
          <div
            role="menu"
            aria-label={`Actions for ${openMenu.user.name}`}
            data-user-action-menu
            style={{
              position: "fixed",
              top: openMenu.top,
              left: openMenu.left,
              transform: openMenu.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[95] min-w-[188px] rounded-[12px] p-1.5 bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--shadow-lg)]"
          >
            <Link
              role="menuitem"
              href={`/admin/users/${openMenu.user.id}`}
              onClick={() => setOpenMenu(null)}
              className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
            >
              <EyeIcon
                className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0"
                strokeWidth={1.75}
              />
              <span>View Details</span>
            </Link>

            {openMenu.user.store && (
              <Link
                role="menuitem"
                href={`/admin/stores/${openMenu.user.store.id}`}
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
              >
                <StoreIcon
                  className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0"
                  strokeWidth={1.75}
                />
                <span>View Store</span>
              </Link>
            )}

            {canManageRoles && (
              <>
                <div className="my-1 border-t border-[var(--dash-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const target = openMenu.user;
                    setOpenMenu(null);
                    setRoleTarget({
                      id: target.id,
                      name: target.name,
                      email: target.email,
                      role: target.role,
                    });
                  }}
                  className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-brand)] hover:bg-[var(--dash-brand)] hover:text-white transition-colors duration-150 text-left cursor-pointer"
                >
                  <ShieldCheckIcon
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>Change Role</span>
                </button>
              </>
            )}
          </div>,
          document.body,
        )}

      <UpdateUserRoleModal
        user={roleTarget}
        currentActorId={currentActorId}
        onClose={() => setRoleTarget(null)}
        onSuccess={(nextRole) => {
          showToast(
            "Role updated",
            `${roleTarget?.name ?? "User"} is now ${nextRole.replace("_", " ")}.`,
            "success",
          );
          void fetchUsers(query, false);
        }}
      />
    </div>
  );
}
