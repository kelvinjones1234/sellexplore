import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import SessionSync from "@/src/components/session-sync";
import AdminShell from "./components/admin-shell";

export const metadata: Metadata = {
  title: {
    default: "Admin Console",
    template: "%s | SellExplore Admin",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);

  return (
    <>
      <SessionSync />
      <AdminShell actor={actor}>{children}</AdminShell>
    </>
  );
}
