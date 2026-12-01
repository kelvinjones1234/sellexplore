"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BadgeCheckIcon,
  ShieldCheckIcon,
  ShieldIcon,
  StoreIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type { AdminAuditLogDTO } from "@/src/lib/admin/audit";
import type { AdminUserDetailDTO } from "@/src/lib/admin/users";
import type { UserRole } from "@/src/lib/auth/roles";
import { getStoreUrl } from "@/src/lib/site";
import AdminPageHeader from "./admin-page-header";
import UpdateUserRoleModal from "./update-user-role-modal";

interface UserDetailClientProps {
  user: AdminUserDetailDTO;
  currentActorId: string;
  canManageRoles: boolean;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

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
        label: "Standard User",
        classes:
          "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]",
        icon: null,
      };
  }
}

function AuditLogSection({
  title,
  href,
  linkLabel,
  emptyMessage,
  entries,
}: {
  title: string;
  href: string;
  linkLabel: string;
  emptyMessage: string;
  entries: AdminAuditLogDTO[];
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="dash-section-title">{title}</h2>
        <Link
          href={href}
          className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1"
        >
          <span>{linkLabel}</span>
          <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Link>
      </div>

      <div className="dash-card overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-6 text-center dash-body-sm">{emptyMessage}</div>
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {entries.map((entry) => (
              <div key={entry.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)] font-mono text-[11px] font-medium">
                      {entry.action}
                    </span>
                    <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                      {entry.actor.name}
                    </span>
                    <span className="text-[12px] text-[var(--dash-ink-tertiary)]">
                      ({entry.actor.email})
                    </span>
                    {entry.targetId && (
                      <span className="font-mono text-[11px] text-[var(--dash-ink-muted)]">
                        → {entry.targetType}:{entry.targetId}
                      </span>
                    )}
                  </div>

                  <span className="font-mono text-[11.5px] text-[var(--dash-ink-muted)] tabular-nums">
                    {formatDateTime(entry.createdAt)}
                    {entry.ipAddress ? ` · ${entry.ipAddress}` : ""}
                  </span>
                </div>

                <pre className="p-2.5 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] font-mono text-[11.5px] text-[var(--dash-ink-secondary)] overflow-x-auto">
                  {JSON.stringify(entry.metadata, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default function UserDetailClient({
  user,
  currentActorId,
  canManageRoles,
}: UserDetailClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [showRoleModal, setShowRoleModal] = useState(false);

  const isSelf = user.id === currentActorId;
  const roleMeta = getRoleBadgeMeta(user.role);
  const fullName =
    user.firstName || user.lastName
      ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
      : user.name;

  return (
    <div className="space-y-4 md:space-y-5">
      <AdminPageHeader
        title={user.name}
        subtitle={user.email}
        backHref="/admin/users"
        backLabel="Back to users"
        stackActionsOnMobile
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {user.store && (
              <Link
                href={`/admin/stores/${user.store.id}`}
                className="dash-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px]"
              >
                <StoreIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>View store</span>
              </Link>
            )}

            {canManageRoles && (
              <button
                type="button"
                onClick={() => setShowRoleModal(true)}
                className="dash-btn-primary inline-flex items-center gap-1.5 h-9 px-4 text-[12.5px]"
              >
                <ShieldCheckIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>Change role</span>
              </button>
            )}
          </div>
        }
      />

      {/* Stat Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="dash-card p-4">
          <p className="dash-overline">Account Role</p>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border ${roleMeta.classes}`}
            >
              {roleMeta.icon === "super" && (
                <ShieldCheckIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
              )}
              {roleMeta.icon === "mod" && (
                <ShieldIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
              )}
              <span>{roleMeta.label}</span>
            </span>
          </div>
          <p className="dash-caption mt-2">
            {isSelf ? "Your active account" : "Current permission level"}
          </p>
        </div>

        <div className="dash-card p-4">
          <p className="dash-overline">Storefront</p>
          {user.store ? (
            <>
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border capitalize ${
                    user.store.status === "suspended"
                      ? "bg-[var(--dash-surface)] text-[var(--dash-danger)] border-[var(--dash-danger)]"
                      : user.store.status === "maintenance"
                        ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                        : "bg-[var(--dash-surface)] text-[var(--dash-success)] border-[var(--dash-success)]"
                  }`}
                >
                  {user.store.status}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]">
                  {user.store.plan}
                </span>
              </div>
              <p className="dash-caption mt-2 truncate">
                {user.store.storeName}
              </p>
            </>
          ) : (
            <>
              <p className="dash-metric mt-1.5">None</p>
              <p className="dash-caption mt-1">No store linked</p>
            </>
          )}
        </div>

        <div className="dash-card p-4">
          <p className="dash-overline">Catalog &amp; Orders</p>
          <p className="dash-metric mt-1.5">
            {user.store ? user.store.productsCount : 0}
          </p>
          <p className="dash-caption mt-1 tabular-nums">
            {user.store
              ? `${user.store.ordersCount} orders`
              : "No store activity"}
          </p>
        </div>

        <div className="dash-card p-4">
          <p className="dash-overline">Member Since</p>
          <p className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] mt-2 tabular-nums">
            {formatShortDate(user.createdAt)}
          </p>
          <p className="dash-caption mt-1.5 tabular-nums">
            {user.adminActionsCount > 0
              ? `${user.adminActionsCount} admin actions logged`
              : "Account created"}
          </p>
        </div>
      </section>

      {/* Account Profile & Linked Storefront */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="dash-card p-4 sm:p-5 space-y-3">
          <h2 className="dash-section-title">Account Profile</h2>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <div>
              <dt className="dash-overline">Full Name</dt>
              <dd className="mt-1 font-medium text-[var(--dash-ink)]">
                {fullName}
              </dd>
            </div>

            <div>
              <dt className="dash-overline">Email</dt>
              <dd className="mt-1 text-[var(--dash-ink-secondary)] break-all">
                {user.email}
              </dd>
            </div>

            <div>
              <dt className="dash-overline">Phone</dt>
              <dd className="mt-1 font-mono text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                {user.phone || "—"}
              </dd>
            </div>

            <div>
              <dt className="dash-overline">Joined</dt>
              <dd className="mt-1 font-mono text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                {formatDateTime(user.createdAt)}
              </dd>
            </div>

            <div>
              <dt className="dash-overline">Last Updated</dt>
              <dd className="mt-1 font-mono text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                {formatDateTime(user.updatedAt)}
              </dd>
            </div>

            <div className="sm:col-span-2">
              <dt className="dash-overline">User ID</dt>
              <dd className="mt-1 font-mono text-[12px] text-[var(--dash-ink-tertiary)] break-all">
                {user.id}
              </dd>
            </div>

            {user.bio && (
              <div className="sm:col-span-2">
                <dt className="dash-overline">Bio</dt>
                <dd className="mt-1 dash-body-sm">{user.bio}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="dash-card p-4 sm:p-5 space-y-3 flex flex-col justify-between">
          {user.store ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="dash-section-title">Linked Storefront</h2>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <Link
                        href={`/admin/stores/${user.store.id}`}
                        className="text-[14px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                      >
                        {user.store.storeName}
                      </Link>
                      {user.store.isVerified && (
                        <BadgeCheckIcon
                          className="w-4 h-4 text-[var(--dash-brand)] shrink-0"
                          strokeWidth={1.75}
                        />
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-0.5">
                      {user.store.location} · {user.store.nicheName}
                    </p>
                  </div>

                  <a
                    href={getStoreUrl(user.store.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-3 text-[12px] shrink-0"
                  >
                    <span>/{user.store.slug}</span>
                    <ArrowUpRightIcon
                      className="w-3.5 h-3.5"
                      strokeWidth={1.75}
                    />
                  </a>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize border ${
                      user.store.status === "suspended"
                        ? "bg-[var(--dash-surface)] text-[var(--dash-danger)] border-[var(--dash-danger)]"
                        : user.store.status === "maintenance"
                          ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                          : "bg-[var(--dash-surface)] text-[var(--dash-success)] border-[var(--dash-success)]"
                    }`}
                  >
                    {user.store.status}
                  </span>

                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]">
                    Plan: {user.store.plan}
                  </span>

                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]">
                    Bachs:{" "}
                    {user.store.bachsAccountId
                      ? user.store.bachsOnboardingStatus.replaceAll("_", " ")
                      : "Not connected"}
                  </span>
                </div>

                <div className="flex items-center gap-3 flex-wrap text-[12.5px] text-[var(--dash-ink-secondary)] tabular-nums pt-1">
                  <span>{user.store.productsCount} products</span>
                  <span className="text-[var(--dash-ink-muted)]">·</span>
                  <span>{user.store.ordersCount} orders</span>
                  <span className="text-[var(--dash-ink-muted)]">·</span>
                  <span>{user.store.customersCount} customers</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--dash-border)]">
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                  Store created {formatDateTime(user.store.createdAt)}
                </p>
                <Link
                  href={`/admin/stores/${user.store.id}`}
                  className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1 shrink-0"
                >
                  <span>Manage store</span>
                  <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Link>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-6">
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mb-3 text-[var(--dash-ink-tertiary)]">
                <StoreIcon className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <p className="dash-item-title">No storefront linked</p>
              <p className="dash-body-sm mt-1 max-w-xs">
                This user account does not currently own a store on SellExplore.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Account Audit Trail */}
      <AuditLogSection
        title="Account Audit Trail"
        href="/admin/audit-logs?targetType=USER"
        linkLabel="All user logs"
        emptyMessage="No account governance actions have been logged for this user yet."
        entries={user.targetAuditLogs}
      />

      {/* Admin Actions Performed by this User (if any) */}
      {user.actorAuditLogs.length > 0 && (
        <AuditLogSection
          title="Recent Admin Actions Performed"
          href={`/admin/audit-logs?actor=${encodeURIComponent(user.email)}`}
          linkLabel="All actor logs"
          emptyMessage="No admin actions recorded."
          entries={user.actorAuditLogs}
        />
      )}

      <UpdateUserRoleModal
        user={
          showRoleModal
            ? {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
              }
            : null
        }
        currentActorId={currentActorId}
        onClose={() => setShowRoleModal(false)}
        onSuccess={(nextRole) => {
          showToast(
            "Role updated",
            `${user.name} is now ${nextRole.replace("_", " ")}.`,
            "success",
          );
          router.refresh();
        }}
      />
    </div>
  );
}
