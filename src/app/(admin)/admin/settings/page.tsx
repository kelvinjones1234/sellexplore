import { requireAdminPage } from "@/src/lib/auth";
import { SettingsIcon } from "@/src/components/icons";
import AdminPageHeader from "../components/admin-page-header";
import AdminRoleBadge from "../components/admin-role-badge";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const actor = await requireAdminPage(["SUPER_ADMIN"]);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Platform Settings"
        subtitle="Global platform configuration and privileged access controls."
        actions={<AdminRoleBadge role={actor.role} />}
      />

      <div className="dash-card p-8 text-center">
        <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
          <SettingsIcon className="w-5 h-5" strokeWidth={1.6} />
        </div>
        <p className="dash-item-title">Super Admin Settings</p>
        <p className="dash-body-sm mt-1 max-w-md mx-auto">
          Restricted to SUPER_ADMIN accounts. Feature flags, admin role
          assignments, and system configuration will live here.
        </p>
      </div>
    </div>
  );
}
