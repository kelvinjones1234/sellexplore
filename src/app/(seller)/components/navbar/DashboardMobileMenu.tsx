"use client";

import React, { useState } from "react";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronDownIcon,
  CreditCardIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  PackageIcon,
  SettingsIcon,
  ShoppingCartIcon,
  UserIcon,
  XIcon,
  StoreIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import LogoutButton from "../LogOutButton";

interface MobileNavbarProps {
  isOpen: boolean;
  toggleMenu: () => void;
  storeName?: string | null;
  storeLogo?: string | null;
}

// NavLinks with nested children for "Orders"
const navLinks = [
  {
    href: "/dashboard/get-started",
    label: "Get Started",
    icon: LayoutDashboardIcon,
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
    icon: ShoppingCartIcon,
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
        icon: UserIcon,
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

const MobileNavbar: React.FC<MobileNavbarProps> = ({
  isOpen,
  toggleMenu,
  storeName,
  storeLogo,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const [openSubMenu, setOpenSubMenu] = useState<string | null>(null);

  const toggleSubMenu = (href: string, label: string) => {
    setOpenSubMenu(openSubMenu === label ? null : label);
    router.push(href);
  };

  return (
    <div
      className={`fixed inset-0 z-50 transition-all duration-300 ${
        isOpen ? "visible opacity-100" : "invisible opacity-0"
      }`}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 dark:bg-black/70"
        onClick={toggleMenu}
      />

      {/* Mobile Menu - slides from left */}
      <div
        className={`absolute top-0 left-0 h-full w-80 max-w-[85vw] bg-[var(--color-bg-surface)] shadow-2xl transform transition-transform duration-300 z-50 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-2 border-b border-[var(--color-border-default)]">
            <div className="px-2 w-full">
              <div className="flex items-center p-2 rounded-[1rem] gap-4 bg-[var(--color-bg-secondary)]">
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
                <h2 className="font-semibold text-[var(--color-brand-primary)] truncate">
                  {storeName ?? "Store name"}
                </h2>
              </div>
            </div>
            <button
              onClick={toggleMenu}
              className="p-2 rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              <XIcon
                width={20}
                height={20}
                className="text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]"
              />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-4 py-6">
            <ul className="space-y-2">
              {navLinks.map(({ href, label, icon: Icon, children }) => {
                const isActive = pathname === href;

                if (children) {
                  const isOpen = openSubMenu === label;
                  return (
                    <li key={label}>
                      <button
                        onClick={() => toggleSubMenu(href, label)}
                        className={`group flex items-center justify-between w-full px-3 py-2.5 rounded-lg text-[.8rem] font-medium transition-colors ${
                          isOpen
                            ? "bg-[var(--color-bg-secondary)] text-[var(--color-brand-primary)]"
                            : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)]"
                        }`}
                      >
                        <div className="flex items-center">
                          <Icon
                            className={`h-5 w-5 mr-3 ${
                              isOpen
                                ? "text-[var(--color-brand-primary)]"
                                : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]"
                            }`}
                          />
                          {label}
                        </div>
                        <ChevronDownIcon
                          className={`w-4 h-4 transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <ul className="ml-8 mt-2 space-y-2 border-l border-[var(--color-border-default)]">
                          {children.map(({ href, label, icon: SubIcon }) => {
                            const isSubActive = pathname === href;
                            return (
                              <li key={href}>
                                <Link
                                  href={href}
                                  className={`group flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                                    isSubActive
                                      ? "bg-[var(--color-bg-secondary)] text-[var(--color-brand-primary)]"
                                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)]"
                                  }`}
                                  onClick={toggleMenu}
                                >
                                  <SubIcon
                                    className={`h-4 w-4 mr-2 ${
                                      isSubActive
                                        ? "text-[var(--color-brand-primary)]"
                                        : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]"
                                    }`}
                                  />
                                  {label}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                }

                return (
                  <li key={href}>
                    <Link
                      href={href}
                      className={`group flex items-center px-3 py-2.5 rounded-lg text-[.8rem] font-medium transition-colors ${
                        isActive
                          ? "bg-[var(--color-bg-secondary)] text-[var(--color-brand-primary)]"
                          : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                      onClick={toggleMenu}
                    >
                      <Icon
                        className={`h-5 w-5 mr-3 ${
                          isActive
                            ? "text-[var(--color-brand-primary)]"
                            : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)]"
                        }`}
                      />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Logout Button at Bottom */}
          <div className="p-6 border-t border-[var(--color-border-default)]">
            <LogoutButton />
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobileNavbar;
