"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogOutButton from "./LogOutButton";
import {
  BanknoteIcon,
  PackageIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  ShoppingCartIcon,
  UsersIcon,
  RocketIcon,
  RefreshCwIcon,
  UserIcon,
  TruckIcon,
  StoreIcon,
  FileTextIcon,
} from "../../../components/icons";

interface SidebarProps {
  storeName?: string | null;
  storeLogo?: string | null;
}

interface NavChild {
  href: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }>;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }>;
  children?: NavChild[];
}

const workspaceLinks: NavItem[] = [
  {
    href: "/dashboard/get-started",
    label: "Get Started",
    icon: RocketIcon,
  },
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboardIcon,
  },
  {
    href: "/dashboard/product",
    label: "Products",
    icon: PackageIcon,
  },
  {
    href: "/dashboard/order",
    label: "Orders",
    icon: TruckIcon,
    children: [
      {
        href: "/dashboard/order/invoices",
        label: "Invoices",
        icon: FileTextIcon,
      },
      {
        href: "/dashboard/order/cart",
        label: "Cart",
        icon: ShoppingCartIcon,
      },
      {
        href: "/dashboard/order/customers",
        label: "Customers",
        icon: UsersIcon,
      },
    ],
  },
  {
    href: "/dashboard/payment",
    label: "Payouts & Earnings",
    icon: BanknoteIcon,
  },
];

const settingsLinks: NavItem[] = [
  {
    href: "/dashboard/store-settings",
    label: "Store settings",
    icon: SettingsIcon,
  },
  {
    href: "/dashboard/profile-settings",
    label: "Profile",
    icon: UserIcon,
  },
  {
    href: "/dashboard/subscription",
    label: "Subscription",
    icon: RefreshCwIcon,
  },
];

const Sidebar = ({ storeName, storeLogo }: SidebarProps) => {
  const pathname = usePathname();
  const getLinkClasses = (isActive: boolean) =>
    `relative isolate w-full group flex items-center gap-2.5 px-2.5 py-2 text-[13px] font-medium tracking-[-0.01em] rounded-full transition-[transform,color] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[var(--color-brand-primary)] ${
      isActive
        ? "text-[var(--dash-brand)]"
        : "text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink"
    }`;

  const getHoverPillClasses = (isActive: boolean) =>
    `pointer-events-none absolute inset-0 -z-10 rounded-full bg-black/[0.05] transition-opacity duration-150 ${
      isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
    }`;

  const getIconClasses = () => "size-6 shrink-0 text-inherit";

  const renderNavGroup = (title: string, items: NavItem[]) => (
    <div>
      <p className="dash-overline px-2.5 mb-1.5">{title}</p>
      <div className="space-y-0.5">
        {items.map(({ href, label, icon: Icon, children }) => {
          const isChildActive =
            children?.some(
              (c) => pathname === c.href || pathname.startsWith(`${c.href}/`),
            ) ?? false;
          const isActive =
            !isChildActive &&
            (pathname === href ||
              (href !== "/dashboard" && pathname.startsWith(`${href}/`)));

          return (
            <div key={href}>
              {children ? (
                <div>
                  <Link
                    href={href}
                    aria-current={isActive ? "page" : undefined}
                    className={getLinkClasses(isActive)}
                  >
                    <span aria-hidden="true" className={getHoverPillClasses(isActive)} />
                    <Icon className={getIconClasses()} />
                    <span className="flex-1 text-left truncate">{label}</span>
                  </Link>

                  <div className="ml-5 mt-0.5 pl-2.5 space-y-0.5 border-l border-[var(--dash-border)]">
                    {children.map(
                      ({ href: subHref, label: subLabel, icon: SubIcon }) => {
                        const isSubActive =
                          pathname === subHref ||
                          pathname.startsWith(`${subHref}/`);
                        return (
                          <Link
                            key={subHref}
                            href={subHref}
                            aria-current={isSubActive ? "page" : undefined}
                            className={getLinkClasses(isSubActive)}
                          >
                            <span aria-hidden="true" className={getHoverPillClasses(isSubActive)} />
                            <SubIcon className={getIconClasses()} />
                            <span className="truncate">{subLabel}</span>
                          </Link>
                        );
                      },
                    )}
                  </div>
                </div>
              ) : (
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={getLinkClasses(isActive)}
                >
                  <span aria-hidden="true" className={getHoverPillClasses(isActive)} />
                  <Icon className={getIconClasses()} />
                  <span className="flex-1 text-left truncate">{label}</span>
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <aside className="flex flex-col h-full w-full bg-[var(--dash-surface)]">
      {/* Header (Store Identity) */}
      <div className="px-3 pt-4 pb-3 border-b border-[var(--dash-border)] shrink-0">
        <div className="flex items-center gap-2.5 p-2 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
          {storeLogo ? (
            <img
              src={storeLogo}
              alt={storeName ?? "Store logo"}
              className="h-9 w-9 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="h-9 w-9 bg-[var(--dash-brand)] rounded-[8px] flex items-center justify-center shrink-0">
              <StoreIcon className="h-4 w-4 text-[var(--dash-on-brand)]" strokeWidth={1.6} />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] truncate">
              {storeName ?? "Your Store"}
            </p>
            <p className="text-[11px] font-normal text-[var(--dash-ink-tertiary)] truncate">
              Seller workspace
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Seller navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {renderNavGroup("Workspace", workspaceLinks)}
        {renderNavGroup("Settings", settingsLinks)}
      </nav>

      {/* Pinned Footer */}
      <div className="p-2.5 border-t border-[var(--dash-border)] shrink-0">
        <LogOutButton />
      </div>
    </aside>
  );
};

export default Sidebar;
