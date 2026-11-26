"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  BanknoteIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  PackageIcon,
  RocketIcon,
  SettingsIcon,
  ShoppingCartIcon,
  UserIcon,
  UsersIcon,
  TruckIcon,
  XIcon,
  StoreIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import LogoutButton from "../log-out-button";

interface MobileNavbarProps {
  isOpen: boolean;
  toggleMenu: () => void;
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

const subscribeHydration = () => () => {};

const MobileNavbar: React.FC<MobileNavbarProps> = ({
  isOpen,
  toggleMenu,
  storeName,
  storeLogo,
}) => {
  const pathname = usePathname();
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        toggleMenu();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, toggleMenu]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const getItemClasses = (isActive: boolean) =>
    `relative isolate w-full group flex items-center gap-2.5 min-h-[44px] px-2.5 py-2 text-[13px] font-medium tracking-[-0.01em] rounded-full transition-[transform,color] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[var(--color-brand-primary)] ${
      isActive
        ? "text-[var(--dash-brand)]"
        : "text-[var(--color-muted-gray)] hover:text-ink focus-visible:text-ink"
    }`;

  const getHoverPillClasses = (isActive: boolean) =>
    `pointer-events-none absolute inset-0 -z-10 rounded-full bg-black/[0.05] transition-opacity duration-150 ${
      isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
    }`;

  const renderGroup = (title: string, items: NavItem[]) => (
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

          if (children) {
            return (
              <li key={label}>
                <Link
                  href={href}
                  onClick={toggleMenu}
                  aria-current={isActive ? "page" : undefined}
                  className={getItemClasses(isActive)}
                >
                  <span aria-hidden="true" className={getHoverPillClasses(isActive)} />
                  <Icon className="size-6 shrink-0 text-inherit" />
                  <span className="flex-1 text-left truncate">{label}</span>
                </Link>
                <ul className="ml-5 mt-0.5 pl-2.5 space-y-0.5 border-l border-[var(--dash-border)]">
                  {children.map(({ href: subHref, label: subLabel, icon: SubIcon }) => {
                    const isSubActive =
                      pathname === subHref ||
                      pathname.startsWith(`${subHref}/`);
                    return (
                      <li key={subHref}>
                        <Link
                          href={subHref}
                          onClick={toggleMenu}
                          aria-current={isSubActive ? "page" : undefined}
                          className={getItemClasses(isSubActive)}
                        >
                          <span aria-hidden="true" className={getHoverPillClasses(isSubActive)} />
                          <SubIcon className="size-6 shrink-0 text-inherit" />
                          <span className="truncate">{subLabel}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          }

          return (
            <li key={href}>
              <Link
                href={href}
                onClick={toggleMenu}
                aria-current={isActive ? "page" : undefined}
                className={getItemClasses(isActive)}
              >
                <span aria-hidden="true" className={getHoverPillClasses(isActive)} />
                <Icon className="size-6 shrink-0 text-inherit" />
                <span className="flex-1 text-left truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );

  if (!isHydrated) {
    return null;
  }

  return createPortal(
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-[100] md:hidden transition-[opacity,visibility] duration-200 ${
        isOpen ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
      }`}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/35 backdrop-blur-[1px] touch-none"
        onClick={toggleMenu}
      />

      {/* Mobile Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Dashboard navigation"
        className={`relative h-[100dvh] w-72 max-w-[85vw] bg-[var(--dash-surface)] border-r border-[var(--dash-border)] shadow-[var(--shadow-lg)] transform transition-transform duration-200 ease-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-3 py-3 border-b border-[var(--dash-border)] shrink-0">
            <div className="flex items-center gap-2.5 p-2 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex-1 min-w-0">
              {storeLogo ? (
                <img
                  src={storeLogo}
                  alt={storeName ?? "Store logo"}
                  className="h-9 w-9 object-cover shrink-0 rounded-full"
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

            <button
              type="button"
              onClick={toggleMenu}
              aria-label="Close navigation menu"
              className="inline-flex items-center justify-center w-11 h-11 rounded-[10px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
            >
              <XIcon className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>

          {/* Navigation Links */}
          <nav aria-label="Mobile seller navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
            {renderGroup("Workspace", workspaceLinks)}
            {renderGroup("Settings", settingsLinks)}
          </nav>

          {/* Logout Button at Bottom */}
          <div className="p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] border-t border-[var(--dash-border)] shrink-0">
            <LogoutButton />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default MobileNavbar;
