import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import SessionSync from "@/src/components/session-sync";
import Sidebar from "../components/desktop-sidebar";
import DashboardNavbar from "../components/navbar/dashboard-navbar";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireSessionOrRedirect({ role: "SELLER" });

  let store = session.user.storeId
    ? await prisma.store.findFirst({
        where: { id: session.user.storeId, ownerId: session.user.id },
        select: { id: true, store_name: true, slug: true, logo: true },
      })
    : null;

  if (!store) {
    store = await prisma.store.findFirst({
      where: { ownerId: session.user.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, store_name: true, slug: true, logo: true },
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
    if (user.role === "SUPER_ADMIN") {
      redirect("/admin/dashboard");
    }
    redirect("/onboarding");
  }

  return (
    <div className="dash-shell flex h-screen overflow-hidden">
      <SessionSync />
      {/* Sidebar */}
      <div className="hidden md:flex w-[240px] shrink-0 bg-[var(--dash-surface)] border-r border-[var(--dash-border)]">
        <Sidebar
          storeName={store.store_name}
          storeLogo={store.logo ?? null}
        />
      </div>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[var(--dash-canvas)]">
        <DashboardNavbar
          storeName={store.store_name}
          storeSlug={store.slug}
          storeLogo={store.logo ?? null}
        />
        <div className="flex-1 overflow-auto">{children}</div>
      </main>
    </div>
  );
}
