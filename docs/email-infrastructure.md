# Riff Transactional Email Infrastructure

Doc path: `docs/email-infrastructure.md` (matches lowercase `docs/`).

## Progress
- [x] **Chunk 1 — Audit, Doc Contract & Additive Prisma Schema**
  - [x] Targeted repo audit (versions, auth, admin, webhooks, payments)
  - [x] Create `docs/email-infrastructure.md`
  - [x] Add `EmailLog` + `AuthActionToken` models & additive migration (`prisma/migrations/20261214170000_add_email_infrastructure/migration.sql`)
  - [x] Run `npx prisma generate` & `npx tsc --noEmit`
- [x] **Chunk 2 — Brevo Client, Quota Guard & Email Dispatcher**
  - [x] `src/lib/email/types.ts` (shared email types & `EmailProvider` contract)
  - [x] `src/lib/email/providers/brevo.ts` (Brevo v3 REST client, batching, retries, timeout)
  - [x] `src/lib/email/quota.ts` (300/day cap, last 50/day reserved for `P0_CRITICAL`)
  - [x] `src/lib/email/index.ts` (public facade, validation, `EmailLog` persistence, safe metadata, health status)
- [x] **Chunk 3 — Branded Email Templates (HTML + Text)**
  - [x] `src/lib/email/templates/layout.ts` (shared Riff email shell, `escapeHtml`, `formatParagraphs`, `renderCalloutBox`, `renderBaseEmailLayout`)
  - [x] `src/lib/email/templates/auth.ts` (verify, welcome, password reset, security alert)
  - [x] `src/lib/email/templates/admin-vendor.ts` (vendor status update, admin direct notice)
  - [x] `src/lib/email/templates/critical-alerts.ts` (payout status, plan expiry warning, moderation report alert)
  - [x] `src/lib/email/notifications.ts` (typed high-level dispatch helpers)
- [x] **Chunk 4 — Wire Auth & Security Flows (plus Existing Admin & Webhook Triggers)**
  - [x] `src/lib/email/verification.ts` + `src/app/api/auth/verify-email/route.ts` + `src/app/api/auth/verify-email/resend/route.ts` (32-byte SHA-256 `AuthActionToken`, 10-min `EmailLog` rate limit, `StoreSetupProgress.email_verified`, welcome email on verify)
  - [x] Signup verification dispatch in `src/app/api/auth/register/route.ts`
  - [x] Migrate `src/actions/password-recovery.actions.ts` to Brevo (`30`-min expiry, anti-enumeration generic message, `sendSecurityAlertEmail` on reset)
  - [x] Security alert on password change in `src/actions/profile.actions.ts` (`changePasswordAction`)
  - [x] Store verify / suspend / unsuspend & product unlist routes (`src/app/api/admin/stores/[id]/{verify,suspend,unsuspend}/route.ts`, `src/app/api/admin/products/[id]/unlist/route.ts`)
  - [x] Subscription & dispute escalation webhooks (`src/app/api/webhooks/bachs/route.ts`, `src/app/api/webhooks/paystack/route.ts`)
- [x] **Chunk 5 — Admin Email Console & Direct Vendor Notices**
  - [x] `src/app/(admin)/admin/notifications/actions.ts` (`sendVendorNotificationAction`, `sendTestEmailAction`, `getEmailLogsAction`, Zod validation, `canSendEmail` quota pre-check, `requireAdmin` guard)
  - [x] `src/app/(admin)/admin/notifications/page.tsx` (parallel health, vendor list + segment counts, initial 25 `EmailLog` records)
  - [x] `src/app/(admin)/admin/notifications/_components/AdminNotificationsClient.tsx` (solid-surface Health/Quota strip, Single/Segment notice composer with multi-recipient confirmation, filterable `EmailLog` table & mobile cards)
  - [x] `src/app/(admin)/admin/components/admin-sidebar.tsx` (`/admin/notifications` nav link + route title)
- [x] **Chunk 6 — Verification, Hardening & Smoke Tests**
  - [x] Security & reliability audit (secret isolation, log payload redaction, strict `http://`/`https://` `sanitizeUrl` + `escapeHtml`, admin RBAC & quota safety, UI guardrails)
  - [x] Full verification (`npx tsc --noEmit`, `npm run lint`, `npm run build`) & production checklist

## Frozen Repo Contracts
- **Stack**: Next.js `^16.2.10`, Prisma `^7.8.0` (`@prisma/client` + `@prisma/adapter-pg`), Zod `^4.6.7`, `next-auth` `^4.24.14`.
- **Required Env Vars**: `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `NEXT_PUBLIC_APP_URL` (used by `getAppBaseUrl()` in `src/lib/auth/config.ts`).
- **Legacy Mailer**: `src/lib/email/mailer.ts` (nodemailer SMTP) currently used by password recovery & invoices; keep intact until Chunk 4 migrates high-priority flows.
- **Auth Pattern & Token Models**:
  - NextAuth v4 JWT Credentials (`src/lib/auth/options.ts`, `src/app/api/auth/[...nextauth]/route.ts`); SHA-256 helpers `generateOpaqueToken` / `hashOpaqueToken` in `src/lib/auth/tokens.ts`.
  - Existing: `PasswordResetToken` (`password_reset_tokens`) used by `src/actions/password-recovery.actions.ts`. Keep untouched.
  - Added (Chunk 1): `AuthActionToken` (`auth_action_tokens`, enum `EMAIL_VERIFY | PASSWORD_RESET`) for email verification (no prior verification token table existed; `StoreSetupProgress.email_verified` tracks status).
  - Added (Chunk 1): `EmailLog` (`email_logs`) for audit, quota accounting, and admin observability. NEVER store raw OTPs, tokens, or secrets in `metadata`.
- **Exact File Paths to Wire (Chunks 4–5)**:
  - Signup: `src/app/api/auth/register/route.ts`
  - Email verification endpoint/action: `MISSING` (create in Chunk 4)
  - Forgot / reset password: `src/actions/password-recovery.actions.ts`
  - Password change alert: `src/actions/profile.actions.ts` (`changePasswordAction`)
  - Email change flow: `MISSING`
  - Store verify / suspend / unsuspend: `src/app/api/admin/stores/[id]/verify/route.ts`, `src/app/api/admin/stores/[id]/suspend/route.ts`, `src/app/api/admin/stores/[id]/unsuspend/route.ts`
  - Product moderation takedown / relist: `src/app/api/admin/products/[id]/unlist/route.ts`, `src/app/api/admin/products/[id]/relist/route.ts`
  - Admin direct notice / broadcast: `MISSING` (create in Chunk 5)
  - Admin sidebar nav: `src/app/(admin)/admin/components/admin-sidebar.tsx`
  - Payout settled / failed webhook: `MISSING` (Paystack settlements are read-only in `src/lib/payments/paystack/settlements.query.ts`; `PayoutLog` is legacy Bachs)
  - Subscription lifecycle webhook: `src/lib/payments/bachs/subscriptions.service.ts` (`src/app/api/webhooks/bachs/route.ts`) + admin overrides `src/app/api/admin/subscriptions/[storeId]/{extend,override,revoke}/route.ts`; proactive plan-expiry cron: `MISSING`
  - Dispute escalation webhook: `src/lib/payments/paystack/orders.service.ts` (`charge.dispute.*` via `src/app/api/webhooks/paystack/route.ts`); buyer scam report endpoint: `MISSING`
- **Locked Scope & Quota Rule**:
  - High-priority emails ONLY: (1) Auth & Security, (2) Admin-to-Vendor, (3) Critical Platform Alerts.
  - NO routine order emails (handled by WhatsApp).
  - Brevo free-tier daily cap = `300` emails/UTC-day; `P0_CRITICAL` auth reserve = last `50`/day (skip `P1_HIGH`/`P2_NORMAL` with `SKIPPED_QUOTA` once daily `SENT >= 250`).

## Pending Trigger Wiring
- `sendPayoutStatusEmail`: no live Paystack transfer/payout settlement webhook exists (`src/lib/payments/paystack/settlements.query.ts` is read-only; `PayoutLog` is legacy Bachs).
- Proactive `sendPlanExpiryEmail` pre-expiry reminders: no scheduled plan-expiry cron route exists yet (reactive `PAST_DUE` / `UNPAID` / `CANCELED` webhook alerts are wired in `src/app/api/webhooks/bachs/route.ts`).
- Buyer scam-report escalation for `sendModerationAlertEmail`: no buyer report submission route exists yet (Paystack dispute escalation alerts are wired in `src/app/api/webhooks/paystack/route.ts`).
- Account email-change confirmation/alert: no email-change endpoint or server action exists yet.

## Exported Interfaces & Functions
- _Chunk 1 (Prisma models)_: `EmailLog`, `EmailCategory`, `EmailPriority`, `EmailStatus`, `AuthActionToken`, `AuthActionTokenType`.
- _Chunk 2 (`src/lib/email/`)_:
  - `src/lib/email/types.ts`: `EmailCategory`, `EmailPriority`, `EmailPayload`, `BatchEmailRecipient`, `BatchEmailPayload`, `SendEmailResult`, `BatchEmailItemResult`, `SendBatchEmailResult`, `ProviderSendResult`, `ProviderBatchSendInput`, `ProviderBatchItemResult`, `EmailProvider`, `DailyEmailUsage`, `EmailQuotaCheck`, `EmailHealthStatus`.
  - `src/lib/email/providers/brevo.ts`: `getBrevoConfig(): BrevoConfig`, `BrevoEmailProvider`, `brevoEmailProvider`.
  - `src/lib/email/quota.ts`: `getQuotaLimits(): { dailyLimit: number; p0Reserve: number }`, `getDailyEmailUsage(): Promise<DailyEmailUsage>`, `canSendEmail(priority: EmailPriority, count?: number): Promise<EmailQuotaCheck>`.
  - `src/lib/email/index.ts`: `sendTransactionalEmail(payload: EmailPayload, provider?: EmailProvider): Promise<SendEmailResult>`, `sendBatchTransactionalEmail(payload: BatchEmailPayload, provider?: EmailProvider): Promise<SendBatchEmailResult>`, `getEmailHealthStatus(): Promise<EmailHealthStatus>`, `sanitizeEmailMetadata(metadata?: Record<string, unknown>)` (+ re-exports of types, quota helpers, and Brevo provider).
- _Chunk 3 (`src/lib/email/templates/` & `src/lib/email/notifications.ts`)_:
  - `src/lib/email/templates/layout.ts`: `RenderedEmailTemplate`, `EmailBadgeTone`, `CalloutTone`, `BaseEmailLayoutInput`, `CalloutBoxInput`, `escapeHtml`, `sanitizeHeaderText`, `sanitizeUrl`, `formatParagraphs`, `getSupportEmail`, `renderCalloutBox`, `buildTextFooter`, `renderBaseEmailLayout`.
  - `src/lib/email/templates/auth.ts`: `buildVerifyEmailTemplate`, `buildWelcomeVendorTemplate`, `buildPasswordResetTemplate`, `buildSecurityAlertTemplate`.
  - `src/lib/email/templates/admin-vendor.ts`: `buildVendorStatusTemplate`, `buildAdminDirectNoticeTemplate`.
  - `src/lib/email/templates/critical-alerts.ts`: `buildPayoutStatusTemplate`, `buildPlanExpiryTemplate`, `buildModerationReportAlertTemplate`.
  - `src/lib/email/notifications.ts`: `NotificationDispatchOptions`, `AdminBroadcastRecipientInput`, `SendAdminBroadcastEmailInput`, `sendVerificationEmail`, `sendWelcomeEmail`, `sendPasswordResetEmail`, `sendSecurityAlertEmail`, `sendVendorStatusEmail`, `sendAdminNoticeEmail`, `sendAdminBroadcastEmail`, `sendPayoutStatusEmail`, `sendPlanExpiryEmail`, `sendModerationAlertEmail`.
- _Chunk 4 (`src/lib/email/verification.ts` & wired routes)_:
  - `src/lib/email/verification.ts`: `EMAIL_VERIFY_TTL_MINUTES`, `EMAIL_VERIFY_RESEND_WINDOW_MINUTES`, `EMAIL_VERIFY_RESEND_MAX`, `GENERIC_VERIFICATION_RESEND_MESSAGE`, `issueAndSendEmailVerification`, `consumeEmailVerificationToken`, `resendVerificationEmail`.
  - Wired routes/actions: `src/app/api/auth/register/route.ts`, `src/app/api/auth/verify-email/route.ts`, `src/app/api/auth/verify-email/resend/route.ts`, `src/actions/password-recovery.actions.ts`, `src/actions/profile.actions.ts`, `src/app/api/admin/stores/[id]/verify/route.ts`, `src/app/api/admin/stores/[id]/suspend/route.ts`, `src/app/api/admin/stores/[id]/unsuspend/route.ts`, `src/app/api/admin/products/[id]/unlist/route.ts`, `src/app/api/webhooks/bachs/route.ts`, `src/app/api/webhooks/paystack/route.ts`.
- _Chunk 5 (`src/app/(admin)/admin/notifications/`)_:
  - `src/app/(admin)/admin/notifications/actions.ts`: `VendorSegment`, `AdminVendorOption`, `SerializedEmailLog`, `EmailLogsPageResult`, `SendVendorNotificationResult`, `SendTestEmailResult`, `sendVendorNotificationAction`, `sendTestEmailAction`, `getEmailLogsAction`.
  - `src/app/(admin)/admin/notifications/page.tsx`, `src/app/(admin)/admin/notifications/_components/AdminNotificationsClient.tsx`, and `src/app/(admin)/admin/components/admin-sidebar.tsx`.

## Production Checklist
- **Vercel Environment Variables**:
  - `BREVO_API_KEY` — Brevo v3 transactional API key (server-only, never `NEXT_PUBLIC_*`)
  - `BREVO_SENDER_EMAIL` — verified Brevo sender email address
  - `BREVO_SENDER_NAME` — sender display name (e.g. `Riff`)
  - `NEXT_PUBLIC_APP_URL` — canonical production app URL (e.g. `https://riff.shop`)
  - `EMAIL_DAILY_LIMIT=300` _(optional; defaults to `300`, with `EMAIL_P0_RESERVE` defaulting to `50` for `P0_CRITICAL`)_
- **Database Migration**:
  - Run `npx prisma migrate deploy` against the production database to apply `prisma/migrations/20261214170000_add_email_infrastructure/migration.sql` (`EmailLog`, `AuthActionToken`).
- **Smoke Test**:
  - Sign in as an admin, open `/admin/notifications`, click **Send Test Email**, confirm the log row appears as `SENT`, and verify delivery in Brevo **Transactional -> Email logs**.
- **Future Zero-Code Custom-Domain Swap**:
  - Authenticate `riff.shop` (SPF/DKIM/DMARC) in Brevo, then update only `BREVO_SENDER_EMAIL` (e.g. `no-reply@riff.shop`) in Vercel — no code changes required.
