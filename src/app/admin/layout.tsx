import { redirect } from "next/navigation";
import Link from "next/link";
import { requireSuperAdmin } from "@/src/lib/auth-guard";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await requireSuperAdmin();
  if (!auth.success) redirect("/signin");

  return (
    <div className="min-h-screen bg-neutral-100">
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold">SellExplore Admin</h1>
          <nav className="text-sm text-neutral-600">
            <Link href="/admin/dashboard" className="hover:text-neutral-900">
              Wallet Management
            </Link>
          </nav>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
