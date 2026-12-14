# `/admin/settings` Tracker

## Progress
- [x] **Chunk 1 — Schema, Migration, Bootstrap & Cached Reader**
  - [x] `prisma/schema.prisma` (`PlatformSettings`, `PlanConfig`, `AdminAuditLog` ext)
  - [x] `prisma/migrations/20261211230000_add_platform_settings_plan_configs_audit_ext/migration.sql`
  - [x] `src/lib/platform-settings-shared.ts` & `src/lib/platform-settings-bootstrap.ts`
  - [x] `src/lib/platform-settings.ts` & `src/lib/cache/{tags,invalidate}.ts`
- [x] **Chunk 2 — Validation, Transactional Service & Server Actions**
  - [x] `src/lib/admin/audit.ts` (extended fields & action constants)
  - [x] `src/lib/validations/admin-settings.ts`
  - [x] `src/lib/admin/platform-settings.service.ts`
  - [x] `src/app/(admin)/admin/settings/actions.ts`
- [x] **Chunk 3 — Settings Shell & Shared UI Primitives**
  - [x] `src/app/(admin)/admin/settings/_components/SettingsCard.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/ToggleRow.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/StickySaveBar.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/DangerConfirmModal.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/TagChipInput.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/AdminSettingsShell.tsx`
  - [x] `src/app/(admin)/admin/settings/page.tsx`
- [x] **Chunk 4 — General, Payments & Plans Tabs UI**
  - [x] `src/app/(admin)/admin/settings/_components/tabs/GeneralSettingsTab.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/tabs/PaymentsSettingsTab.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/tabs/PlansSettingsTab.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/AdminSettingsShell.tsx` (wire Tabs 1–3)
- [x] **Chunk 5 — Explore/Wholesale, Moderation & Access/Audit Tabs UI**
  - [x] `src/app/(admin)/admin/settings/_components/tabs/ExploreWholesaleTab.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/tabs/ModerationTrustTab.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/tabs/AccessAuditTab.tsx`
  - [x] `src/app/(admin)/admin/settings/_components/AdminSettingsShell.tsx` (wire Tabs 4–6)
- [x] **Chunk 6 — Runtime Enforcement & QA**
  - [x] Maintenance gate (`src/app/(storefront)/[store]/layout.tsx`, `src/app/(storefront)/[store]/maintenance.tsx`, `src/app/(public)/layout.tsx`) + Signup toggle (`src/app/api/auth/register/route.ts`, `src/app/(auth)/signup/page.tsx`)
  - [x] Checkout & fees (`src/actions/public-store.actions.ts`, `src/actions/checkout.actions.ts`, `src/lib/payments/paystack/{split-math,orders.service}.ts`)
  - [x] Explore rules (`src/lib/cache/queries.ts`), reserved slugs (`src/lib/slugs.ts`, `src/actions/store.actions.ts`), wholesale & plan limits (`src/actions/wholesale.actions.ts`, `src/lib/wholesale/clone.service.ts`, `src/actions/add-product.actions.ts`)

## Frozen Repo Contracts
- **Versions**: `next` `^16.2.10`, `prisma`/`@prisma/client`/`@prisma/adapter-pg` `^7.8.0`, `zod` `^4.6.7`, `react` `19.2.4`, `tailwindcss` `^3.4.19`.
- **Next 16 Conventions**: async `searchParams: Promise<Record<string, string | string[] | undefined>>`. Cache read via `unstable_cache(..., keys, { tags: [PLATFORM_SETTINGS_TAG], revalidate: 300 })`. Invalidate via `invalidatePlatformSettings({ source?: "action" | "route" })` in `src/lib/cache/invalidate.ts` (`"action"` -> `updateTag(tag)`, `"route"` -> `revalidateTag(tag, { expire: 0 })`). `server-only` pkg absent -> use `typeof window !== "undefined"` guard.
- **Admin Auth Guard**: import from `@/src/lib/auth` (`src/lib/admin/auth.ts`):
  - `requireAdmin(allowedRoles?: readonly AdminRole[]): Promise<AdminActor>` (DB-verified, throws `AuthError`)
  - `requireAdminPage(allowedRoles?: readonly AdminRole[]): Promise<AdminActor>` (`/signin` redirect or `notFound()`)
  - `handleAdminApiError(error: unknown): NextResponse`
  - `AdminActor = { id: string; name: string; email: string; role: AdminRole }`; `/admin/settings` requires `["SUPER_ADMIN"]`. Route group is `src/app/(admin)/admin/**`.
- **Enums (`prisma/schema.prisma`)**: `Role { USER, SELLER, MODERATOR, SUPER_ADMIN }`, `StorePlan { FREE, GROW, PRO }`, `StorePlanStatus { ACTIVE, PAST_DUE, CANCELED, MANUAL_OVERRIDE }`.
- **CSS Tokens & Classes (`src/app/globals.css`, `DESIGN.md`)**: Light-mode only (no `dark:`, no `transition-all`). Solid admin tokens under `html:has(.admin-dash)`:
  - Surfaces: `--dash-canvas` (`#f2f4f5`), `--dash-surface` (`#fff`), `--dash-surface-subtle` (`#f8f9fa`), `--dash-surface-inset` (`#eceff1`).
  - Borders: `--dash-border` (`#ececec`), `--dash-border-strong` (`#dddddd`), `--dash-brand-border` (`#ebcbc0`), `--dash-success-border` (`#c3dfd2`), `--dash-danger-border` (`#f2c8c8`).
  - Ink/Accent/Status: `--dash-ink` (`#0f0e0d`), `-secondary` (`#332f2d`), `-tertiary` (`#6e6a68`), `-muted` (`#9a9694`); `--dash-brand` (`#BC5633`), `-hover` (`#A34828`), `-soft` (`#faf0ec`); `--dash-success` (`#16794f`), `--dash-warning` (`#a16207`), `--dash-danger` (`#c83232`) + `-soft`.
  - Classes: `.dash-shell`, `.dash-card` (`--dash-radius-card` 14px/16px), `.dash-title`, `.dash-section-title`, `.dash-item-title`, `.dash-body`, `.dash-body-sm`, `.dash-overline`, `.dash-caption`, `.dash-metric` (`tabular-nums`), `.dash-btn-primary`, `.dash-btn-secondary`. Use Tailwind `tabular-nums` for numeric inputs/tables.
- **Icons (`@/src/components/icons`)**: `SettingsIcon`, `ShieldIcon`, `ShieldCheckIcon`, `LockIcon`, `AlertTriangleIcon`, `AlertCircleIcon`, `CheckCircle2Icon`, `XCircleIcon`, `InfoIcon`, `CreditCardIcon`, `BanknoteIcon`, `LandmarkIcon`, `PercentIcon`, `CrownIcon`, `LayersIcon`, `ExploreGridIcon`, `StoreIcon`, `UsersIcon`, `GlobeIcon`, `MailIcon`, `PhoneIcon`, `MessageCircleIcon`, `FileTextIcon`, `ClockIcon`, `RefreshCwIcon`, `SaveIcon`, `PlusIcon`, `XIcon`, `CheckIcon`, `SearchIcon`, `ExternalLinkIcon`, `Loader2Icon`, `ChevronRightIcon`, `ChevronDownIcon`, `EditIcon`, `Trash2Icon`.
- **Chunk 6 Runtime Consumers**:
  - Maintenance: `src/proxy.ts`, `src/app/(storefront)/[store]/layout.tsx`
  - Signup: `src/app/api/auth/register/route.ts`, `src/app/(auth)/signup/page.tsx`
  - Checkout: `src/actions/checkout.actions.ts`, `src/app/(storefront)/[store]/checkout/page.tsx`, `src/lib/payments/paystack/orders.service.ts`
  - `/explore`: `src/app/(public)/explore/page.tsx`, `src/app/(public)/explore/stores/page.tsx`, `src/actions/explore.actions.ts`, `src/lib/cache/queries.ts`
  - Slug validation: `src/lib/slugs.ts`
  - Wholesale clone: `src/actions/wholesale.actions.ts`, `src/lib/wholesale/clone.service.ts`, `src/lib/wholesale/pricing.ts`
  - Admin nav: `src/app/(admin)/admin/components/admin-sidebar.tsx` (already links `/admin/settings`, `superAdminOnly: true`)

## Exported Interfaces & Actions
```ts
// src/lib/platform-settings.ts (server-only)
export const PLATFORM_SETTINGS_TAG = "platform-settings" as const;
export type PlanTier = "FREE" | "GROW" | "PRO";
export type PaystackMode = "live" | "test" | "missing";
export interface PlatformSettingsDTO {
  id: string; platformName: string; supportEmail: string | null; supportWhatsapp: string | null;
  termsUrl: string | null; privacyUrl: string | null; maintenanceMode: boolean; maintenanceMessage: string | null;
  allowNewSignups: boolean; enablePaystackCheckout: boolean; enableWhatsappCheckout: boolean; enableWholesaleCloning: boolean;
  platformFeeBps: number; platformFeeCapKobo: number; minPayoutKobo: number;
  hideEmptyStores: boolean; minProductsForExplore: number; inactiveStoreHideDays: number; maxWholesaleMarkupPct: number;
  autoFlagReportThreshold: number; reportNotificationEmail: string | null; reservedSlugs: string[]; bannedKeywords: string[];
  updatedAt: string | null; updatedById: string | null; isFallback: boolean;
}
export interface PlanConfigDTO {
  tier: PlanTier; displayName: string; monthlyPriceKobo: number; quarterlyPriceKobo: number;
  maxProducts: number | null; maxWholesaleClones: number | null; allowCustomDomain: boolean;
  allowAnalytics: boolean; gracePeriodDays: number; isActive: boolean; updatedAt: string | null;
}
export interface PaymentEnvHealth {
  paystackConfigured: boolean; paystackMode: PaystackMode; paystackKeyFormatValid: boolean;
  whatsappConfigured: boolean; webhookSecretConfigured: boolean; bachsConfigured: boolean; bachsWebhookSecretConfigured: boolean;
}
export function getPlatformSettings(): Promise<PlatformSettingsDTO>;
export function getPlatformSettingsUncached(): Promise<PlatformSettingsDTO>;
export function getPlanConfigs(): Promise<PlanConfigDTO[]>;
export function getPlanConfig(tier: PlanTier): Promise<PlanConfigDTO>;
export function getPlanConfigsUncached(): Promise<PlanConfigDTO[]>;
export function getPaymentEnvHealth(): PaymentEnvHealth;

// src/lib/validations/admin-settings.ts (client-safe Zod schemas)
export type AdminSettingsErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "NOT_INITIALIZED" | "INTERNAL";
export type AdminSettingsFieldErrors = Record<string, string[]>;
export type AdminSettingsActionResult<T> = { ok: true; data: T } | { ok: false; error: string; code: AdminSettingsErrorCode; fieldErrors?: AdminSettingsFieldErrors };
export type KillSwitchKey = "maintenanceMode" | "pauseNewSignups" | "disablePaystackCheckout";
export type AssignableRole = "USER" | "SELLER" | "MODERATOR" | "SUPER_ADMIN";
export const KILL_SWITCH_CONFIRMATION_TEXT = "CONFIRM" as const;
// Schemas + Inputs: generalSettingsSchema (GeneralSettingsInput), killSwitchSchema (KillSwitchInput: { key, active, reason, confirmationText }),
// paymentsSettingsSchema (PaymentsSettingsInput), planConfigUpdateSchema (PlanConfigUpdateInput), exploreWholesaleSchema (ExploreWholesaleInput),
// moderationTrustSchema (ModerationTrustInput), dangerActionSchema (DangerActionInput), adminRoleUpdateSchema (AdminRoleUpdateInput), auditLogQuerySchema (AuditLogQueryInput: { page?, pageSize?, section?, q? })

// src/app/(admin)/admin/settings/actions.ts ("use server")
export interface SettingsMutationData { settings: PlatformSettingsDTO; changed: boolean; changedKeys: string[]; }
export interface PlanMutationData { plan: PlanConfigDTO; changed: boolean; changedKeys: string[]; }
export interface RoleMutationData { user: { id: string; name: string; email: string; role: AssignableRole; previousRole: AssignableRole }; changed: boolean; }
export interface SettingsAuditLogDTO { id: string; createdAt: string; section: SettingsSection | null; action: string; actorId: string; actorEmail: string | null; actorName: string | null; reason: string | null; beforeState: Record<string, unknown> | null; afterState: Record<string, unknown> | null; ipAddress: string | null; }
export interface SettingsAuditLogPage { items: SettingsAuditLogDTO[]; pagination: { page: number; pageSize: number; total: number; totalPages: number }; }
export function updateGeneralSettingsAction(input: GeneralSettingsInput): Promise<AdminSettingsActionResult<SettingsMutationData>>; // SUPER_ADMIN
export function toggleKillSwitchAction(input: KillSwitchInput): Promise<AdminSettingsActionResult<SettingsMutationData>>; // SUPER_ADMIN
export function updatePaymentsSettingsAction(input: PaymentsSettingsInput): Promise<AdminSettingsActionResult<SettingsMutationData>>; // SUPER_ADMIN
export function updatePlanConfigAction(input: PlanConfigUpdateInput): Promise<AdminSettingsActionResult<PlanMutationData>>; // SUPER_ADMIN
export function updateExploreWholesaleAction(input: ExploreWholesaleInput): Promise<AdminSettingsActionResult<SettingsMutationData>>; // SUPER_ADMIN
export function updateModerationTrustAction(input: ModerationTrustInput): Promise<AdminSettingsActionResult<SettingsMutationData>>; // SUPER_ADMIN | MODERATOR
export function updateAdminRoleAction(input: AdminRoleUpdateInput): Promise<AdminSettingsActionResult<RoleMutationData>>; // SUPER_ADMIN (no self/last demotion)
export function getAuditLogsAction(input?: AuditLogQueryInput): Promise<AdminSettingsActionResult<SettingsAuditLogPage>>; // SUPER_ADMIN | MODERATOR (mod=moderation only)

// src/app/(admin)/admin/settings/_components/* (Chunk 3 UI Primitives & Shell)
export interface SettingsCardProps { title: string; description?: string; variant?: "default" | "danger"; action?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode; className?: string; }
export interface ToggleRowProps { id?: string; label: string; description?: string; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean; danger?: boolean; badge?: React.ReactNode; }
export interface StickySaveBarProps { isDirty: boolean; isSaving: boolean; onDiscard: () => void; onSave: () => void; message?: string; saveLabel?: string; discardLabel?: string; disabled?: boolean; }
export interface DangerConfirmModalProps { open: boolean; title: string; description: string; confirmLabel?: string; expectedText?: string; isSubmitting?: boolean; error?: string | null; onCancel: () => void; onConfirm: (payload: { reason: string; confirmationText: string }) => void | Promise<void>; }
export interface TagChipInputProps { id?: string; label: string; description?: string; values: string[]; onChange: (next: string[]) => void; lockedValues?: readonly string[]; placeholder?: string; normalize?: (raw: string) => string; maxItems?: number; disabled?: boolean; error?: string; }
export type SettingsTabKey = "general" | "payments" | "plans" | "explore" | "moderation" | "access";
export interface AdminRosterMember { id: string; name: string; email: string; role: AssignableRole; createdAt: string; }
export interface AdminSettingsShellProps { actor: AdminActor; initialTab: SettingsTabKey; initialSettings: PlatformSettingsDTO; initialPlans: PlanConfigDTO[]; envHealth: PaymentEnvHealth | null; adminRoster: AdminRosterMember[]; initialAuditLogs: SettingsAuditLogPage; }
```

## Pending Consumers
- Buyer report ingestion / auto-flag (`autoFlagReportThreshold`, `reportNotificationEmail`) and `bannedKeywords` product moderation hook (no public buyer report endpoint exists yet).
- Seller manual payout request minimum (`minPayoutKobo`) and custom domain UI (`allowCustomDomain`) (not yet built).

## Deploy Steps
1. Apply database migration and seed singleton defaults: `npx prisma migrate deploy && npm run settings:bootstrap`
2. Ensure Vercel Environment Variables are set (never stored in DB): `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (plus `BACHS_SECRET_KEY` / `BACHS_WEBHOOK_SECRET` if Bachs billing is active).

## Next Step
All 6 chunks complete (`tsc --noEmit`, `npm run lint`, and `npm run build` passed).
