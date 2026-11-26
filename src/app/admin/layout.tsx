import Link from "next/link";
import { requireSessionOrRedirect } from "@/src/lib/auth";
import SessionSync from "@/src/components/session-sync";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireSessionOrRedirect({ role: "SUPER_ADMIN" });

  return (
    <div className="min-h-screen bg-neutral-100">
      <SessionSync />
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold">SellExplore Admin</h1>
          <nav className="text-sm text-neutral-600">
            <Link href="/admin/dashboard" className="hover:text-neutral-900">
              Connected Accounts
            </Link>
          </nav>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
