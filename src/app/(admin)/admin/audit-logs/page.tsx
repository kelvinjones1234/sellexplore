import { requireAdminPage } from "@/src/lib/auth";
import {
  getAdminAuditFilterOptions,
  queryAdminAuditLogs,
} from "@/src/lib/admin/audit";
import AdminPageHeader from "../components/admin-page-header";
import AuditLogsClient from "../components/audit-logs-client";

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);

  const params = await searchParams;
  const rawPage = Number.parseInt(firstString(params.page) || "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const action = firstString(params.action).trim();
  const targetType = firstString(params.targetType).trim();
  const actor = firstString(params.actor).trim();
  const from = firstString(params.from).trim();
  const to = firstString(params.to).trim();

  const [initialData, initialFilters] = await Promise.all([
    queryAdminAuditLogs({
      page,
      pageSize: 25,
      action: action || undefined,
      targetType: targetType || undefined,
      actor: actor || undefined,
      from: from || undefined,
      to: to || undefined,
    }),
    getAdminAuditFilterOptions(),
  ]);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Audit Logs"
        subtitle="Immutable record of admin sign-ins, role updates, and governance actions."
      />

      <AuditLogsClient
        initialData={initialData}
        initialFilters={initialFilters}
        initialQuery={{
          action,
          targetType,
          actor,
          from,
          to,
          page,
        }}
      />
    </div>
  );
}
