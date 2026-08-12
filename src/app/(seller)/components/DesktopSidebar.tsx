"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import LogOutButton from "./LogOutButton";
import {
  CreditCardIcon,
  PackageIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  ShoppingCartIcon,
  UsersIcon,
  RocketIcon,
  RefreshCwIcon,
  UserIcon,
  TruckIcon,
  ChevronDownIcon,
  StoreIcon,
  FileTextIcon,
} from "../../../components/icons";

interface SidebarProps {
  storeName?: string | null;
  storeLogo?: string | null;
}

const navLinks = [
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
    label: "Payment",
    icon: CreditCardIcon,
  },
  {
    href: "/dashboard/profile-settings",
    label: "Profile",
    icon: UserIcon,
  },
  {
    href: "/dashboard/store-settings",
    label: "Store settings",
    icon: SettingsIcon,
  },
  {
    href: "/dashboard/subscription",
    label: "Subscription",
    icon: RefreshCwIcon,
  },
];

const Sidebar = ({ storeName, storeLogo }: SidebarProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const [openParent, setOpenParent] = useState<string | null>(null);

  const getLinkClasses = (isActive: boolean) => {
    const baseClasses =
      "w-full group flex items-center px-3 mr-2 py-2.5 text-sm font-medium rounded-lg";
    const activeClasses =
      "bg-[var(--color-bg-secondary)] text-[var(--color-brand-primary)]";
    const inactiveClasses =
      "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)]";
    return `${baseClasses} ${isActive ? activeClasses : inactiveClasses}`;
  };

  const getIconClasses = (isActive: boolean) => {
    const baseIconClasses = "h-5 w-5 mr-3";
    const activeIconClasses = "text-[var(--color-brand-primary)]";
    const inactiveIconClasses =
      "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]";
    return `${baseIconClasses} ${
      isActive ? activeIconClasses : inactiveIconClasses
    }`;
  };

  const toggleParent = (href: string) => {
    setOpenParent((prev) => (prev === href ? null : href));
    router.push(href);
  };

  return (
    <div className="h-screen w-full">
      {/* Header (Store Name + Logo) */}
      <div className="py-4 px-2">
        <div className="flex items-center p-3 rounded-xl gap-2 bg-[var(--color-bg-secondary)]">
          {storeLogo ? (
            <img
              src={storeLogo}
              alt={storeName ?? "Store logo"}
              className="h-10 w-10 rounded-full object-cover"
            />
          ) : (
            <div className="h-10 w-10 bg-[var(--color-brand-primary)] rounded-full flex items-center justify-center">
              <StoreIcon className="h-5 w-5 text-[var(--color-on-brand)]" />
            </div>
          )}
          <h2 className="text-[var(--color-brand-primary)] font-semibold truncate">
            {storeName ?? "Store Name"}
          </h2>
        </div>
      </div>

      {/* Navigation */}
      <nav className="mt-6 px-2">
        <div className="space-y-1">
          {navLinks.map(({ href, label, icon: Icon, children }) => {
            // FIX: Added '?? false' to ensure result is always boolean
            const isActive =
              pathname === href ||
              (children?.some((c) => pathname.startsWith(c.href)) ?? false);

            const isOpen = openParent === href;

            return (
              <div key={href}>
                {children ? (
                  <div>
                    {/* Parent Button (not a Link when it has children) */}
                    <button
                      type="button"
                      className={getLinkClasses(isActive)}
                      onClick={() => toggleParent(href)}
                    >
                      <Icon className={getIconClasses(isActive)} />
                      <span className="flex-1 text-left">{label}</span>
                      <ChevronDownIcon
                        className={`w-4 h-4 ml-auto transition-transform ${
                          isOpen ? "rotate-180" : ""
                        } ${
                          isActive
                            ? "text-[var(--color-brand-primary)]"
                            : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]"
                        }`}
                      />
                    </button>

                    {/* Sub-menu */}
                    {isOpen && (
                      <div className="ml-8 mt-1 space-y-1 border-l border-[var(--color-border-default)]">
                        {children.map(
                          ({
                            href: subHref,
                            label: subLabel,
                            icon: SubIcon,
                          }) => {
                            const isSubActive = pathname === subHref;
                            return (
                              <Link
                                key={subHref}
                                href={subHref}
                                className={getLinkClasses(isSubActive).replace(
                                  "mr-2",
                                  "",
                                )}
                              >
                                <SubIcon
                                  className={`h-4 w-4 mr-2 ${
                                    isSubActive
                                      ? "text-[var(--color-brand-primary)]"
                                      : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]"
                                  }`}
                                />
                                {subLabel}
                              </Link>
                            );
                          },
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  // Normal nav item
                  <Link href={href} className={getLinkClasses(isActive)}>
                    <Icon className={getIconClasses(isActive)} />
                    <span className="flex-1 text-left">{label}</span>
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Logout Button (Fixed at the bottom) */}
      <div className="mt-8 mr-3 fixed bottom-0 w-[300px] my-4 px-4">
        <div className="w-full">
          <LogOutButton />
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
