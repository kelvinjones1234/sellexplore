"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  CreditCardIcon,
  CrownIcon,
  ExploreGridIcon,
  InfoIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon,
  XIcon,
} from "@/src/components/icons";
import type { AdminActor } from "@/src/lib/auth";
import type { PaymentEnvHealth } from "@/src/lib/platform-settings";
import {
  formatKobo,
  type PlanConfigDTO,
  type PlatformSettingsDTO,
} from "@/src/lib/platform-settings-shared";
import type { SettingsAuditLogPage } from "@/src/lib/admin/platform-settings.service";
import type { AssignableRole } from "@/src/lib/validations/admin-settings";
import AdminPageHeader from "../../components/admin-page-header";
import { AccessAuditTab } from "./tabs/AccessAuditTab";
import { ExploreWholesaleTab } from "./tabs/ExploreWholesaleTab";
import { GeneralSettingsTab } from "./tabs/GeneralSettingsTab";
import { ModerationTrustTab } from "./tabs/ModerationTrustTab";
import { PaymentsSettingsTab } from "./tabs/PaymentsSettingsTab";
import { PlansSettingsTab } from "./tabs/PlansSettingsTab";

export const SETTINGS_TAB_KEYS = [
  "general",
  "payments",
  "plans",
  "explore",
  "moderation",
  "access",
] as const;

export type SettingsTabKey = (typeof SETTINGS_TAB_KEYS)[number];

export interface AdminRosterMember {
  id: string;
  name: string;
  email: string;
  role: AssignableRole;
  createdAt: string;
}

export interface SettingsToast {
  id: number;
  tone: "success" | "error" | "info";
  message: string;
}

export interface AdminSettingsShellProps {
  actor: AdminActor;
  initialTab: SettingsTabKey;
  initialSettings: PlatformSettingsDTO;
  initialPlans: PlanConfigDTO[];
  envHealth: PaymentEnvHealth | null;
  adminRoster: AdminRosterMember[];
  initialAuditLogs: SettingsAuditLogPage;
}

interface TabDefinition {
  key: SettingsTabKey;
  group: "platform" | "operations";
  label: string;
  shortLabel: string;
  icon: React.ComponentType<
    React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
  >;
  superAdminOnly: boolean;
}

const SETTINGS_TABS: readonly TabDefinition[] = [
  {
    key: "general",
    group: "platform",
    label: "General & Kill Switches",
    shortLabel: "General",
    icon: SettingsIcon,
    superAdminOnly: true,
  },
  {
    key: "payments",
    group: "platform",
    label: "Payments & Fees",
    shortLabel: "Payments",
    icon: CreditCardIcon,
    superAdminOnly: true,
  },
  {
    key: "plans",
    group: "platform",
    label: "Plans & Limits",
    shortLabel: "Plans",
    icon: CrownIcon,
    superAdminOnly: true,
  },
  {
    key: "explore",
    group: "operations",
    label: "Explore & Wholesale",
    shortLabel: "Explore",
    icon: ExploreGridIcon,
    superAdminOnly: true,
  },
  {
    key: "moderation",
    group: "operations",
    label: "Moderation & Trust",
    shortLabel: "Moderation",
    icon: ShieldCheckIcon,
    superAdminOnly: false,
  },
  {
    key: "access",
    group: "operations",
    label: "Access & Audit",
    shortLabel: "Access",
    icon: UsersIcon,
    superAdminOnly: true,
  },
];

function StatusTile({
  label,
  value,
  subtext,
  tone,
  onClick,
}: {
  label: string;
  value: string;
  subtext: string;
  tone: "success" | "warning" | "danger" | "neutral";
  onClick: () => void;
}) {
  const dotClass: Record<typeof tone, string> = {
    success: "bg-[var(--dash-success)]",
    warning: "bg-[var(--dash-warning)]",
    danger: "bg-[var(--dash-danger)]",
    neutral: "bg-[var(--dash-brand)]",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="min-w-[156px] shrink-0 md:min-w-0 snap-start rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border)] px-3.5 py-2.5 text-left hover:border-[var(--dash-border-strong)] active:scale-[0.98] transition-[border-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="dash-overline truncate">{label}</span>
        <span
          aria-hidden="true"
          className={`w-2 h-2 rounded-full shrink-0 ${dotClass[tone]}`}
        />
      </div>
      <p className="mt-1 text-[14px] font-semibold text-[var(--dash-ink)] tabular-nums truncate">
        {value}
      </p>
      <p className="mt-0.5 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
        {subtext}
      </p>
    </button>
  );
}

/**
 * Client shell for `/admin/settings` featuring a live status strip, sticky
 * mobile pill tabs, grouped desktop navigation rail, `?tab=` URL sync, and
 * floating solid feedback toast.
 */
export function AdminSettingsShell({
  actor,
  initialTab,
  initialSettings,
  initialPlans,
  envHealth,
  adminRoster,
  initialAuditLogs,
}: AdminSettingsShellProps) {
  const isSuperAdmin = actor.role === "SUPER_ADMIN";

  const visibleTabs = useMemo(
    () => SETTINGS_TABS.filter((tab) => !tab.superAdminOnly || isSuperAdmin),
    [isSuperAdmin],
  );

  const fallbackTab: SettingsTabKey = visibleTabs[0]?.key ?? "moderation";
  const resolvedInitialTab = visibleTabs.some((t) => t.key === initialTab)
    ? initialTab
    : fallbackTab;

  const [activeTab, setActiveTab] = useState<SettingsTabKey>(resolvedInitialTab);
  const [settings, setSettings] = useState<PlatformSettingsDTO>(initialSettings);
  const [plans, setPlans] = useState<PlanConfigDTO[]>(initialPlans);
  const [roster, setRoster] = useState<AdminRosterMember[]>(adminRoster);
  const [auditLogs, setAuditLogs] = useState<SettingsAuditLogPage>(initialAuditLogs);
  const [toast, setToast] = useState<SettingsToast | null>(null);
  const mobileTabRefs = useRef<Partial<Record<SettingsTabKey, HTMLButtonElement | null>>>(
    {},
  );

  const notify = useCallback(
    (tone: SettingsToast["tone"], message: string) => {
      setToast({ id: Date.now(), tone, message });
    },
    [],
  );

  const handlePlanChange = useCallback((updatedPlan: PlanConfigDTO) => {
    setPlans((prev) =>
      prev.map((plan) => (plan.tier === updatedPlan.tier ? updatedPlan : plan)),
    );
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleSelectTab = useCallback((nextTab: SettingsTabKey) => {
    setActiveTab(nextTab);
    mobileTabRefs.current[nextTab]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.set("tab", nextTab);
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }, []);

  const generalHasWarning = settings.maintenanceMode || !settings.allowNewSignups;
  const paymentsHasWarning =
    !settings.enablePaystackCheckout || (envHealth ? !envHealth.paystackConfigured : false);

  const tabHasWarning = (key: SettingsTabKey): boolean => {
    if (key === "general") return generalHasWarning;
    if (key === "payments") return paymentsHasWarning;
    return false;
  };

  const platformGroupTabs = visibleTabs.filter((t) => t.group === "platform");
  const operationsGroupTabs = visibleTabs.filter((t) => t.group === "operations");

  const paystackTone: "success" | "warning" | "danger" = !settings.enablePaystackCheckout
    ? "danger"
    : envHealth?.paystackMode === "live"
      ? "success"
      : envHealth?.paystackMode === "test"
        ? "warning"
        : "danger";

  const paystackLabel = !settings.enablePaystackCheckout
    ? "Disabled"
    : envHealth?.paystackMode === "live"
      ? "Live"
      : envHealth?.paystackMode === "test"
        ? "Test Mode"
        : "Key Missing";

  const toastStyles: Record<SettingsToast["tone"], string> = {
    success:
      "bg-[var(--dash-success-soft)] border-[var(--dash-success-border)] text-[var(--dash-success)]",
    error:
      "bg-[var(--dash-danger-soft)] border-[var(--dash-danger-border)] text-[var(--dash-danger)]",
    info: "bg-[var(--dash-surface)] border-[var(--dash-border-strong)] text-[var(--dash-ink)]",
  };

  const renderDesktopGroup = (title: string, items: TabDefinition[]) => {
    if (items.length === 0) return null;
    return (
      <div>
        <p className="dash-overline px-3 pt-2 pb-1.5">{title}</p>
        <div className="space-y-0.5">
          {items.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            const hasWarn = tabHasWarning(tab.key);
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.key)}
                className={`min-h-[44px] w-full rounded-[10px] px-3 text-[13px] font-medium flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                  isActive
                    ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                    : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </span>
                {hasWarn && (
                  <span
                    aria-label="Attention needed"
                    className="w-2 h-2 rounded-full bg-[var(--dash-danger)] shrink-0"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 overflow-x-clip pb-6">
      <AdminPageHeader
        title="Platform Settings"
        subtitle="Global platform controls, checkout rails, plans, and audit governance."
        actions={
          <div className="flex items-center gap-2">
            {settings.updatedAt && (
              <span className="hidden sm:inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] tabular-nums">
                Updated {settings.updatedAt.slice(0, 10)}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium border ${
                settings.maintenanceMode
                  ? "bg-[var(--dash-danger-soft)] border-[var(--dash-danger-border)] text-[var(--dash-danger)]"
                  : "bg-[var(--dash-success-soft)] border-[var(--dash-success-border)] text-[var(--dash-success)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${
                  settings.maintenanceMode
                    ? "bg-[var(--dash-danger)]"
                    : "bg-[var(--dash-success)]"
                }`}
              />
              <span>{settings.maintenanceMode ? "Maintenance" : "Live"}</span>
            </span>
          </div>
        }
      />

      {settings.isFallback && (
        <div
          role="status"
          className="rounded-[12px] bg-[var(--dash-warning-soft)] border border-[#e7d3a3] text-[var(--dash-warning)] px-4 py-3 text-[13px] flex items-start gap-2.5"
        >
          <AlertTriangleIcon
            className="w-4 h-4 shrink-0 mt-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="min-w-0">
            Serving default platform settings because the settings tables are not
            initialized yet. Apply the database migration before saving changes.
          </p>
        </div>
      )}

      {isSuperAdmin && (
        <div className="flex md:grid md:grid-cols-4 gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-0.5">
          <StatusTile
            label="Platform Status"
            value={settings.maintenanceMode ? "Maintenance" : "Operational"}
            subtext={
              settings.maintenanceMode
                ? "Public storefronts paused"
                : "Storefronts serving normally"
            }
            tone={settings.maintenanceMode ? "danger" : "success"}
            onClick={() => handleSelectTab("general")}
          />
          <StatusTile
            label="New Signups"
            value={settings.allowNewSignups ? "Open" : "Paused"}
            subtext={
              settings.allowNewSignups
                ? "Merchants can register"
                : "Registration gated"
            }
            tone={settings.allowNewSignups ? "success" : "danger"}
            onClick={() => handleSelectTab("general")}
          />
          <StatusTile
            label="Paystack Rail"
            value={paystackLabel}
            subtext={
              settings.enableWhatsappCheckout
                ? "WhatsApp rail active"
                : "WhatsApp rail off"
            }
            tone={paystackTone}
            onClick={() => handleSelectTab("payments")}
          />
          <StatusTile
            label="Platform Fee"
            value={`${(settings.platformFeeBps / 100).toFixed(2)}%`}
            subtext={
              settings.platformFeeCapKobo > 0
                ? `Cap ${formatKobo(settings.platformFeeCapKobo)}`
                : `${settings.platformFeeBps} bps · Uncapped`
            }
            tone="neutral"
            onClick={() => handleSelectTab("payments")}
          />
        </div>
      )}

      {/* Sticky Mobile Horizontal Pill Tabs (<lg) */}
      <div className="lg:hidden sticky top-0 z-20 -mx-3 px-3 py-2 sm:-mx-6 sm:px-6 bg-[var(--dash-canvas)] border-b border-[var(--dash-border)]">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory"
        >
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            const hasWarn = tabHasWarning(tab.key);
            return (
              <button
                key={tab.key}
                ref={(node) => {
                  mobileTabRefs.current[tab.key] = node;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.key)}
                className={`min-h-[44px] shrink-0 snap-start px-3.5 rounded-full text-[13px] font-medium border inline-flex items-center gap-2 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                  isActive
                    ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                    : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.65} aria-hidden="true" />
                <span>{tab.shortLabel}</span>
                {hasWarn && (
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isActive ? "bg-white" : "bg-[var(--dash-danger)]"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Rail + Tab Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[244px_minmax(0,1fr)] gap-4 lg:gap-5 items-start">
        <aside className="hidden lg:block sticky top-4 rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-2">
          <div role="tablist" aria-orientation="vertical" className="space-y-3">
            {renderDesktopGroup("Platform", platformGroupTabs)}
            {renderDesktopGroup("Operations", operationsGroupTabs)}
          </div>
        </aside>

        <div role="tabpanel" className="min-w-0 space-y-4">
          {activeTab === "general" && (
            <GeneralSettingsTab
              settings={settings}
              onSettingsChange={setSettings}
              onNotify={notify}
            />
          )}

          {activeTab === "payments" && (
            <PaymentsSettingsTab
              settings={settings}
              envHealth={envHealth}
              onSettingsChange={setSettings}
              onNotify={notify}
            />
          )}

          {activeTab === "plans" && (
            <PlansSettingsTab
              plans={plans}
              onPlanChange={handlePlanChange}
              onNotify={notify}
            />
          )}

          {activeTab === "explore" && (
            <ExploreWholesaleTab
              settings={settings}
              onSettingsChange={setSettings}
              onNotify={notify}
            />
          )}

          {activeTab === "moderation" && (
            <ModerationTrustTab
              settings={settings}
              onSettingsChange={setSettings}
              onNotify={notify}
            />
          )}

          {activeTab === "access" && (
            <AccessAuditTab
              actor={actor}
              roster={roster}
              auditLogs={auditLogs}
              onRosterChange={setRoster}
              onAuditLogsChange={setAuditLogs}
              onNotify={notify}
            />
          )}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[360px] z-40 rounded-[12px] border shadow-[var(--shadow-md)] px-4 py-2.5 text-[13px] flex items-center justify-between gap-3 ${toastStyles[toast.tone]}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {toast.tone === "success" && (
              <CheckCircle2Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            {toast.tone === "error" && (
              <AlertCircleIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            {toast.tone === "info" && (
              <InfoIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            <span className="font-medium truncate">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-full inline-flex items-center justify-center hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer shrink-0"
          >
            <XIcon className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}

export default AdminSettingsShell;
