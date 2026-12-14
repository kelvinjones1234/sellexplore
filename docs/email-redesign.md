# Riff Transactional Email Redesign

Doc path: `docs/email-redesign.md` (matches lowercase `docs/`).

## Progress
- [x] **Chunk 1 — Audit, Design Spec & Shared Responsive Email Layout**
  - [x] Audited all 10 templates across `src/lib/email/templates/**` and `src/lib/invoices/email.ts` against `DESIGN.md`, `.interface-design/system.md`, and `docs/DESIGN_SYSTEM.md`
  - [x] Rebuilt `src/lib/email/templates/layout.ts` with mobile-first responsive CSS (`@media` for `<= 600px` and `<= 480px`), Apple Mail / iOS auto-format protection, MSO Outlook desktop wrappers + VML pill CTAs, semantic status badge pills, hero metric blocks, onboarding step checklists, and stacking detail rows
- [x] **Chunk 2 — Migrate & Polish All Email Templates**
  - [x] `src/lib/email/templates/auth.ts` (`buildVerifyEmailTemplate`, `buildWelcomeVendorTemplate`, `buildPasswordResetTemplate`, `buildSecurityAlertTemplate`)
  - [x] `src/lib/email/templates/admin-vendor.ts` (`buildVendorStatusTemplate`, `buildAdminDirectNoticeTemplate`)
  - [x] `src/lib/email/templates/critical-alerts.ts` (`buildPayoutStatusTemplate`, `buildPlanExpiryTemplate`, `buildModerationReportAlertTemplate`)
  - [x] `src/lib/invoices/email.ts` (`buildInvoiceEmailHtml` / `sendInvoiceEmail` — store-branded receipt with hero amount summary, line-item preview, dual responsive pill CTAs)
  - [x] Full verification (`npx tsc --noEmit`, `eslint`, unit & visual viewport rendering tests)

## Extracted Brand Tokens
Source: `DESIGN.md`, `.interface-design/system.md`, `src/app/globals.css`.

| Role | Token / Hex | Notes |
|------|-------------|-------|
| Canvas background | `#F2F4F5` | `--color-canvas-mist` (outer email bg) |
| Card surface | `#FFFFFF` | `--color-pure-white` |
| Subtle inset surface | `#F8F9FA` | `--dash-surface-subtle` (detail rows, metric hero, next-steps card, neutral callout) |
| Card border & radius | `#EBEBEB` / `20px` (`16px` mobile) | `--color-faint-border`, concentric inner radius `12px` |
| Secondary CTA border | `#DCDAD8` | Crisp hairline pill border for secondary actions |
| Primary ink | `#0F0E0D` | `--dash-ink` (headings, wordmark, hero figures, detail values) |
| Secondary ink | `#332F2D` | `--dash-ink-secondary` (body copy) |
| Tertiary / Muted ink | `#6E6A68` | `--dash-ink-tertiary` (footer, meta, detail labels — WCAG AA >= 4.5:1) |
| Primary CTA fill / hover / text | `#BC5633` / `#A34828` / `#FFFFFF` | `--color-brand-primary` Terracotta, pill `9999px`, `46px` height, full-width on mobile |
| Status: neutral | bg `#F2F4F5` · border `#E2E4E6` · text `#332F2D` | Solid hex + status indicator dot |
| Status: info (brand) | bg `#FAF0EC` · border `#EBCBC0` · text `#9A4224` | Solid hex + status indicator dot |
| Status: success | bg `#EEF8F3` · border `#C3DFD2` · text `#16794F` | Solid hex + status indicator dot |
| Status: warning | bg `#FEF9EC` · border `#F3DFB0` · text `#854D0E` | Solid hex + status indicator dot |
| Status: danger | bg `#FEF2F2` · border `#F2C8C8` · text `#B91C1C` | Solid hex + status indicator dot |
| Brand wordmark | `logo-orange.png` (`#BC5633`) | Official transparent PNG (`47×36`, `405:310` aspect ratio from `810×620` source), styled `alt="Riff"` fallback |
| Font stack | `-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` | Web-safe geometric sans, `400 / 500 / 600` weight grades |

## Template Inventory
10 templates total (9 Brevo transactional templates in `src/lib/email/templates/` + 1 store-branded SMTP invoice template):
- `src/lib/email/templates/auth.ts`:
  - `buildVerifyEmailTemplate(input: VerifyEmailTemplateInput): RenderedEmailTemplate`
  - `buildWelcomeVendorTemplate(input: WelcomeVendorTemplateInput): RenderedEmailTemplate`
  - `buildPasswordResetTemplate(input: PasswordResetTemplateInput): RenderedEmailTemplate`
  - `buildSecurityAlertTemplate(input: SecurityAlertTemplateInput): RenderedEmailTemplate`
- `src/lib/email/templates/admin-vendor.ts`:
  - `buildVendorStatusTemplate(input: VendorStatusTemplateInput): RenderedEmailTemplate`
  - `buildAdminDirectNoticeTemplate(input: AdminDirectNoticeTemplateInput): RenderedEmailTemplate`
- `src/lib/email/templates/critical-alerts.ts`:
  - `buildPayoutStatusTemplate(input: PayoutStatusTemplateInput): RenderedEmailTemplate`
  - `buildPlanExpiryTemplate(input: PlanExpiryTemplateInput): RenderedEmailTemplate`
  - `buildModerationReportAlertTemplate(input: ModerationReportAlertTemplateInput): RenderedEmailTemplate`
- `src/lib/invoices/email.ts` (store-branded via `src/lib/email/mailer.ts` `sendMail`):
  - `buildInvoiceEmailHtml(invoice: InvoiceData, viewUrl: string, pdfUrl: string): string`
  - `sendInvoiceEmail(invoice: InvoiceData): Promise<{ delivered: boolean; error?: string }>`

## Layout Contract
Exports from `src/lib/email/templates/layout.ts`:
- Types: `RenderedEmailTemplate`, `EmailBadgeTone`, `CalloutTone`, `EmailDetailRow`, `EmailFeature`, `EmailMetricHero`, `EmailStepItem`, `BaseEmailLayoutInput`, `CalloutBoxInput`
- Constants: `EMAIL_BRAND_TOKENS`, `EMAIL_BADGE_STYLES`, `EMAIL_FONT_STACK`
- Helpers:
  - `escapeHtml(value: string): string`
  - `safeUrl(url: string): string` (`http://`/`https://` only, else `""`)
  - `sanitizeUrl(url: string): string | null`
  - `sanitizeHeaderText(value: string): string`
  - `extractGreetingName(name?: string | null): string`
  - `renderGreeting(name?: string | null): string`
  - `formatParagraphs(text: string): string`
  - `renderBadgePill(text: string, tone?: EmailBadgeTone): string`
  - `renderMetricHero(metric: EmailMetricHero): string`
  - `renderDetailRows(rows: Array<{ label: string; value: string }>): string`
  - `renderStepsList(title: string, steps: EmailStepItem[]): string`
  - `renderCalloutBox(input: CalloutBoxInput): string`
  - `renderEmailHead(title: string): string`
  - `renderPreheader(preheader: string): string`
  - `renderActionButtons(options): string`
  - `getSupportEmail(override?: string): string`
  - `buildTextFooter(footerNote: string, supportEmail?: string): string`
  - `renderBaseEmailLayout(input: BaseEmailLayoutInput): string`
