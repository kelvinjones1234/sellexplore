"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ExploreGridIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  LockIcon,
  LogOutIcon,
  PackageIcon,
  RefreshCwIcon,
  TrendingUpIcon,
  SettingsIcon,
  ShieldCheckIcon,
  StoreIcon,
} from "@/src/components/icons";
import type { AdminRole } from "@/src/lib/auth/roles";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<
    React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
  >;
  superAdminOnly?: boolean;
}

export const ADMIN_PLATFORM_LINKS: AdminNavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/admin/stores", label: "Stores", icon: StoreIcon },
  { href: "/admin/products", label: "Products", icon: PackageIcon },
  {
    href: "/admin/explore",
    label: "Explore",
    icon: ExploreGridIcon,
    superAdminOnly: true,
  },
  {
    href: "/admin/subscriptions",
    label: "Subscriptions",
    icon: RefreshCwIcon,
  },
  {
    href: "/admin/ad-pools",
    label: "Ad Pools",
    icon: TrendingUpIcon,
  },
];

export const ADMIN_GOVERNANCE_LINKS: AdminNavItem[] = [
  { href: "/admin/audit-logs", label: "Audit Logs", icon: FileTextIcon },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: SettingsIcon,
    superAdminOnly: true,
  },
];

export const ADMIN_ROUTE_TITLES: Array<{
  match: (pathname: string) => boolean;
  title: string;
}> = [
  { match: (p) => p === "/admin", title: "Overview" },
  { match: (p) => p.startsWith("/admin/stores"), title: "Stores" },
  { match: (p) => p.startsWith("/admin/products"), title: "Products" },
  { match: (p) => p.startsWith("/admin/explore"), title: "Explore Curation" },
  {
    match: (p) => p.startsWith("/admin/subscriptions"),
    title: "Subscriptions",
  },
  {
    match: (p) => p.startsWith("/admin/ad-pools"),
    title: "Niche Ad Pools",
  },
  { match: (p) => p.startsWith("/admin/audit-logs"), title: "Audit Logs" },
  { match: (p) => p.startsWith("/admin/settings"), title: "Settings" },
];

export function getAdminRouteTitle(pathname: string): string {
  const matched = ADMIN_ROUTE_TITLES.find((item) => item.match(pathname));
  return matched ? matched.title : "Admin Console";
}

interface AdminNavContentProps {
  role: AdminRole;
  onNavigate?: () => void;
  minTapTarget?: boolean;
}

export function AdminNavContent({
  role,
  onNavigate,
  minTapTarget = false,
}: AdminNavContentProps) {
  const pathname = usePathname();

  const getLinkClasses = (isActive: boolean) =>
    `relative isolate w-full group flex items-center gap-2.5 ${
      minTapTarget ? "min-h-[44px]" : ""
    } px-2.5 py-2 text-[13px] font-medium tracking-[-0.01em] rounded-full transition-[transform,color] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[var(--dash-brand)] ${
      isActive
        ? "text-[var(--dash-brand)]"
        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] focus-visible:text-[var(--dash-ink)]"
    }`;

  const getHoverPillClasses = (isActive: boolean) =>
    `pointer-events-none absolute inset-0 -z-10 rounded-full bg-black/[0.05] transition-opacity duration-150 ${
      isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
    }`;

  const renderGroup = (title: string, items: AdminNavItem[]) => {
    const visibleItems = items.filter(
      (item) => !item.superAdminOnly || role === "SUPER_ADMIN",
    );
    if (visibleItems.length === 0) return null;

    return (
      <div>
        <p className="dash-overline px-2.5 mb-1.5">{title}</p>
        <ul className="space-y-0.5">
          {visibleItems.map(({ href, label, icon: Icon, superAdminOnly }) => {
            const isActive =
              href === "/admin"
                ? pathname === "/admin"
                : pathname === href || pathname.startsWith(`${href}/`);

            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={getLinkClasses(isActive)}
                >
                  <span
                    aria-hidden="true"
                    className={getHoverPillClasses(isActive)}
                  />
                  <Icon className="size-5 shrink-0 text-inherit" strokeWidth={1.6} />
                  <span className="flex-1 text-left truncate">{label}</span>
                  {superAdminOnly && (
                    <LockIcon
                      className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
                      aria-hidden="true"
                      strokeWidth={1.75}
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <>
      <nav
        aria-label="Admin navigation"
        className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5"
      >
        {renderGroup("Platform", ADMIN_PLATFORM_LINKS)}
        {renderGroup("Governance", ADMIN_GOVERNANCE_LINKS)}
      </nav>

      <div className="p-2.5 border-t border-[var(--dash-border)] shrink-0">
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/signin" })}
          className="group flex items-center gap-2.5 w-full min-h-[44px] px-2.5 py-2 text-[13px] font-medium tracking-[-0.01em] text-[var(--dash-ink-tertiary)] rounded-[10px] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[color,background-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
        >
          <LogOutIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.6} />
          <span>Sign Out</span>
        </button>
      </div>
    </>
  );
}

export function AdminBrandHeader() {
  return (
    <div className="flex items-center gap-2.5 p-2 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] min-w-0 flex-1">
      <div className="h-9 w-9 bg-[var(--dash-brand)] rounded-[8px] flex items-center justify-center shrink-0">
        <ShieldCheckIcon
          className="h-4 w-4 text-[var(--dash-on-brand)]"
          strokeWidth={1.75}
        />
      </div>
      <div className="min-w-0">
        <p className="text-[13.5px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] truncate">
          SellExplore
        </p>
        <p className="text-[11px] font-normal text-[var(--dash-ink-tertiary)] truncate">
          Admin Console
        </p>
      </div>
    </div>
  );
}
