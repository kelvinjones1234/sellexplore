import React from "react";
import { ShieldCheckIcon, ShieldIcon } from "@/src/components/icons";
import type { AdminRole } from "@/src/lib/auth/roles";

interface AdminRoleBadgeProps {
  role: AdminRole;
  className?: string;
}

export default function AdminRoleBadge({
  role,
  className = "",
}: AdminRoleBadgeProps) {
  const isSuperAdmin = role === "SUPER_ADMIN";

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium tracking-[0.02em] leading-none border shrink-0 ${
        isSuperAdmin
          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
      } ${className}`.trim()}
    >
      {isSuperAdmin ? (
        <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      ) : (
        <ShieldIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      )}
      <span>{isSuperAdmin ? "Super Admin" : "Moderator"}</span>
    </span>
  );
}
