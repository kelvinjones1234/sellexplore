import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { NOINDEX_ROBOTS, SITE_NAME } from "@/src/lib/seo/config";
import SessionSync from "@/src/components/session-sync";
import AdminShell from "./components/admin-shell";

export const metadata: Metadata = {
  title: {
    default: "Admin Console",
    template: `%s | ${SITE_NAME} Admin`,
  },
  robots: NOINDEX_ROBOTS,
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
