import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminRole, requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { NOINDEX_ROBOTS, SITE_NAME } from "@/src/lib/seo/config";
import { AlertTriangleIcon } from "@/src/components/icons";
import SessionSync from "@/src/components/session-sync";
import Sidebar from "../components/desktop-sidebar";
import DashboardNavbar from "../components/navbar/dashboard-navbar";

export const metadata: Metadata = {
  title: {
    default: "Seller Dashboard",
    template: `%s | ${SITE_NAME} Dashboard`,
  },
  robots: NOINDEX_ROBOTS,
};

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireSessionOrRedirect({
    role: "SELLER",
    requireVerifiedEmail: true,
  });

  const storeSelect = {
    id: true,
    store_name: true,
    slug: true,
    logo: true,
    suspendedAt: true,
    suspendedReason: true,
  } as const;

  let store = session.user.storeId
    ? await prisma.store.findFirst({
        where: { id: session.user.storeId, ownerId: session.user.id },
        select: storeSelect,
      })
    : null;

  if (!store) {
    store = await prisma.store.findFirst({
      where: { ownerId: session.user.id },
      orderBy: { createdAt: "asc" },
      select: storeSelect,
    });
  }

  if (!store) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true },
    });
    if (!user) {
      redirect("/signin?sessionExpired=1");
    }
    if (isAdminRole(user.role)) {
      redirect("/admin/overview");
    }
    if (session.user.hasStore) {
      // DB has no store while the JWT cookie still reports hasStore=true.
      // Sync the cookie client-side first to prevent a proxy redirect loop.
      return <SessionSync syncAndRedirectTo="/onboarding" />;
    }
    redirect("/onboarding");
  }

  const isSuspended = Boolean(store.suspendedAt);

  return (
    <div className="dash-shell flex min-h-[100dvh] md:h-[100dvh] md:overflow-hidden">
      <SessionSync />
      {/* Sidebar */}
      <div className="hidden md:flex w-[240px] shrink-0 bg-[var(--dash-surface)] border-r border-[var(--dash-border)]">
        <Sidebar
          storeName={store.store_name}
          storeLogo={store.logo ?? null}
        />
      </div>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-x-clip md:overflow-hidden bg-[var(--dash-canvas)]">
        <DashboardNavbar
          storeName={store.store_name}
          storeSlug={store.slug}
          storeLogo={store.logo ?? null}
        />
        {isSuspended && (
          <div
            role="alert"
            className="shrink-0 px-3 sm:px-6 py-3 bg-[var(--dash-danger-soft)] border-b border-[var(--dash-danger-border)] flex items-start gap-2.5"
          >
            <AlertTriangleIcon
              className="w-4 h-4 text-[var(--dash-danger)] shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <div className="min-w-0 text-[12.5px] leading-[1.45] text-[var(--dash-ink-secondary)]">
              <p className="font-semibold text-[var(--dash-danger)]">
                Your store is currently suspended
              </p>
              <p className="mt-0.5">
                {store.suspendedReason
                  ? `Reason: ${store.suspendedReason}. `
                  : ""}
                Your public storefront is offline and editing or publishing
                products and templates is disabled. Past orders, invoices, and
                payout records remain accessible in read-only mode.
              </p>
            </div>
          </div>
        )}
        <div className="flex-1 min-w-0 md:overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}
