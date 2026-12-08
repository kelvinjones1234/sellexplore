"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRightIcon, MenuIcon } from "@/src/components/icons";
import MobileNavbar from "./dashboard-mobile-menu";
import { getStoreUrl } from "@/src/lib/site";

interface DashboardNavbarProps {
  storeName?: string | null;
  storeSlug?: string | null;
  storeLogo?: string | null;
}

const ROUTE_TITLES: Array<{ match: (pathname: string) => boolean; title: string }> = [
  { match: (p) => p.startsWith("/dashboard/get-started"), title: "Get Started" },
  { match: (p) => p.startsWith("/dashboard/overview"), title: "Overview" },
  { match: (p) => p.startsWith("/dashboard/product/add-product"), title: "Add Product" },
  { match: (p) => p.startsWith("/dashboard/product"), title: "Products" },
  { match: (p) => p.startsWith("/dashboard/wholesale"), title: "Wholesale" },
  { match: (p) => p.startsWith("/dashboard/order/invoices"), title: "Invoices" },
  { match: (p) => p.startsWith("/dashboard/order/cart"), title: "Cart" },
  { match: (p) => p.startsWith("/dashboard/order/customers"), title: "Customers" },
  { match: (p) => p.startsWith("/dashboard/order"), title: "Orders" },
  { match: (p) => p.startsWith("/dashboard/analytics"), title: "Analytics" },
  { match: (p) => p.startsWith("/dashboard/payments"), title: "Bank & Payouts" },
  { match: (p) => p.startsWith("/dashboard/payment"), title: "Bank & Payouts" },
  { match: (p) => p.startsWith("/dashboard/profile-settings"), title: "Profile" },
  { match: (p) => p.startsWith("/dashboard/store-settings/store-appearance/templates"), title: "Templates" },
  { match: (p) => p.startsWith("/dashboard/store-settings"), title: "Store Settings" },
  { match: (p) => p.startsWith("/dashboard/store-details"), title: "Store Details" },
  { match: (p) => p.startsWith("/dashboard/subscription"), title: "Subscription" },
  { match: (p) => p.startsWith("/dashboard/themes"), title: "Theme Editor" },
  { match: (p) => p.startsWith("/dashboard/template"), title: "Storefront Builder" },
];

function getRouteTitle(pathname: string): string {
  const matched = ROUTE_TITLES.find((item) => item.match(pathname));
  return matched ? matched.title : "Dashboard";
}

const DashboardNavbar = ({
  storeName,
  storeSlug,
  storeLogo,
}: DashboardNavbarProps) => {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((prev) => !prev);
  };

  const pageTitle = getRouteTitle(pathname);
  const storeTarget = storeSlug || storeName;

  return (
    <>
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-6 bg-[var(--dash-surface)] border-b border-[var(--dash-border)] shrink-0 flex items-center justify-between gap-3">
        {/* Left: Mobile drawer button + contextual route title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={toggleMobileMenu}
            aria-label="Open navigation menu"
            aria-expanded={isMobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 -ml-1.5 rounded-[10px] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
          >
            <MenuIcon className="w-5 h-5" strokeWidth={1.6} />
          </button>

          <span className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] truncate">
            {pageTitle}
          </span>
        </div>

        {/* Right: Calm secondary View Store link */}
        <div className="flex items-center gap-2 shrink-0">
          {storeTarget && (
            <Link
              href={getStoreUrl(storeTarget)}
              target="_blank"
              rel="noopener noreferrer"
              className="dash-btn-secondary inline-flex items-center gap-1.5 h-8 px-3.5 text-[12.5px]"
            >
              <span>View store</span>
              <ArrowUpRightIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" strokeWidth={1.75} />
            </Link>
          )}
        </div>
      </header>

      {/* Mobile navbar overlay */}
      <MobileNavbar
        isOpen={isMobileMenuOpen}
        toggleMenu={toggleMobileMenu}
        storeName={storeName}
        storeLogo={storeLogo}
      />
    </>
  );
};

export default DashboardNavbar;
