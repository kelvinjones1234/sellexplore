"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogOutButton from "./log-out-button";
import {
  BanknoteIcon,
  BarChart3Icon,
  LayersIcon,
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
} from "@/src/components/icons";

interface SidebarProps {
  storeName?: string | null;
  storeLogo?: string | null;
}

interface NavChild {
  href: string;
  label: string;
  icon: React.ComponentType<
    React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
  >;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<
    React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
  >;
  children?: NavChild[];
}

const workspaceLinks: NavItem[] = [
  {
    href: "/dashboard/get-started",
    label: "Get Started",
    icon: RocketIcon,
  },
  {
    href: "/dashboard/overview",
    label: "Overview",
    icon: LayoutDashboardIcon,
  },
  {
    href: "/dashboard/product",
    label: "Products",
    icon: PackageIcon,
  },
  {
    href: "/dashboard/wholesale",
    label: "Wholesale",
    icon: LayersIcon,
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
    href: "/dashboard/analytics",
    label: "Analytics",
    icon: BarChart3Icon,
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
    label: "Settings",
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

interface SellerStoreHeaderProps {
  storeName?: string | null;
  storeLogo?: string | null;
}

/**
 * Shared store identity header rendered at the top of the seller desktop sidebar
 * and mobile navigation drawer.
 */
export function SellerStoreHeader({
  storeName,
  storeLogo,
}: SellerStoreHeaderProps) {
  return (
    <div className="flex items-center gap-2.5 p-2 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] min-w-0 flex-1">
      {storeLogo ? (
        <div className="h-9 w-9 rounded-full bg-[var(--dash-surface)] ring-1 ring-black/10 overflow-hidden flex items-center justify-center p-1.5 shrink-0">
          <img
            src={storeLogo}
            alt={storeName ?? "Store logo"}
            className="w-full h-full object-contain"
          />
        </div>
      ) : (
        <div className="h-9 w-9 bg-[var(--dash-brand)] rounded-full flex items-center justify-center shrink-0">
          <StoreIcon
            className="h-4 w-4 text-[var(--dash-on-brand)]"
            strokeWidth={1.6}
          />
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
  );
}

interface SellerNavContentProps {
  onNavigate?: () => void;
  minTapTarget?: boolean;
  ariaLabel?: string;
}

/**
 * Shared seller dashboard navigation list matching the Admin Console menu styling.
 */
export function SellerNavContent({
  onNavigate,
  minTapTarget = false,
  ariaLabel = "Seller navigation",
}: SellerNavContentProps) {
  const pathname = usePathname();

  const getLinkClasses = (isActive: boolean) =>
    `w-full group flex items-center gap-2.5 ${
      minTapTarget ? "min-h-[44px]" : ""
    } px-3 py-2 text-[13px] font-medium tracking-[-0.01em] rounded-full transition-[transform,color,background-color] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[var(--dash-brand)] ${
      isActive
        ? "bg-[var(--dash-brand)] text-white"
        : "text-[var(--dash-ink-tertiary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] focus-visible:text-[var(--dash-ink)]"
    }`;

  const renderNavGroup = (title: string, items: NavItem[]) => (
    <div>
      <p className="dash-overline px-2.5 mb-1.5">{title}</p>
      <ul className="space-y-0.5">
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
            <li key={href}>
              {children ? (
                <div>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={getLinkClasses(isActive)}
                  >
                    <Icon className="size-5 shrink-0 text-inherit" strokeWidth={1.6} />
                    <span className="flex-1 text-left truncate">{label}</span>
                  </Link>

                  <ul className="ml-5 mt-0.5 pl-2.5 space-y-0.5 border-l border-[var(--dash-border)]">
                    {children.map(
                      ({ href: subHref, label: subLabel, icon: SubIcon }) => {
                        const isSubActive =
                          pathname === subHref ||
                          pathname.startsWith(`${subHref}/`);
                        return (
                          <li key={subHref}>
                            <Link
                              href={subHref}
                              onClick={onNavigate}
                              aria-current={isSubActive ? "page" : undefined}
                              className={getLinkClasses(isSubActive)}
                            >
                              <SubIcon
                                className="size-5 shrink-0 text-inherit"
                                strokeWidth={1.6}
                              />
                              <span className="flex-1 text-left truncate">
                                {subLabel}
                              </span>
                            </Link>
                          </li>
                        );
                      },
                    )}
                  </ul>
                </div>
              ) : (
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={getLinkClasses(isActive)}
                >
                  <Icon className="size-5 shrink-0 text-inherit" strokeWidth={1.6} />
                  <span className="flex-1 text-left truncate">{label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <nav
      aria-label={ariaLabel}
      className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5"
    >
      {renderNavGroup("Workspace", workspaceLinks)}
      {renderNavGroup("Settings", settingsLinks)}
    </nav>
  );
}

const Sidebar = ({ storeName, storeLogo }: SidebarProps) => {
  return (
    <aside className="flex flex-col h-full w-full bg-[var(--dash-surface)]">
      {/* Header (Store Identity) */}
      <div className="px-3 pt-4 pb-3 border-b border-[var(--dash-border)] shrink-0">
        <SellerStoreHeader storeName={storeName} storeLogo={storeLogo} />
      </div>

      {/* Navigation */}
      <SellerNavContent />

      {/* Pinned Footer */}
      <div className="p-2.5 border-t border-[var(--dash-border)] shrink-0">
        <LogOutButton />
      </div>
    </aside>
  );
};

export default Sidebar;
