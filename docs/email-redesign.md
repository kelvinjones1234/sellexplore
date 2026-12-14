# Riff Transactional Email Redesign

Doc path: `docs/email-redesign.md` (matches lowercase `docs/`).

## Progress
- [x] **Chunk 1 — Audit, Design Spec & Shared Email Layout**
  - [x] Targeted audit of landing page (`src/app/(public)/page.tsx`, `layout.tsx`, `hero-section.tsx`, `get-started-button.tsx`, `general-footer.tsx`), `src/app/globals.css`, `DESIGN.md`, `docs/email-infrastructure.md`, and `src/lib/email/**`
  - [x] Create `docs/email-redesign.md`
  - [x] Rebuild `src/lib/email/templates/layout.ts`
  - [x] Verify `npx tsc --noEmit` and `npx eslint src/lib/email/templates/layout.ts`
- [~] **Chunk 2 — Migrate All Email Templates to New Brand System**
  - [ ] `src/lib/email/templates/auth.ts` (`buildVerifyEmailTemplate`, `buildWelcomeVendorTemplate`, `buildPasswordResetTemplate`, `buildSecurityAlertTemplate`)
  - [ ] `src/lib/email/templates/admin-vendor.ts` (`buildVendorStatusTemplate`, `buildAdminDirectNoticeTemplate`)
  - [ ] `src/lib/email/templates/critical-alerts.ts` (`buildPayoutStatusTemplate`, `buildPlanExpiryTemplate`, `buildModerationReportAlertTemplate`)
  - [ ] `src/lib/invoices/email.ts` (`sendInvoiceEmail` / inline `buildInvoiceEmailHtml` — align tokens while preserving store branding)
  - [ ] Full verification (`npx tsc --noEmit`, `eslint`)

## Extracted Landing Page Brand Tokens
Source: `DESIGN.md`, `src/app/globals.css` (`.shop-landing` + solid admin tokens), `src/app/(public)/components/general-footer.tsx`.

| Role | Token / Hex | Notes |
|------|-------------|-------|
| Canvas background | `#F2F4F5` | `--color-canvas-mist` (outer email bg) |
| Card surface | `#FFFFFF` | `--color-pure-white` |
| Subtle inset surface | `#F8F9FA` | `--dash-surface-subtle` (detail rows, neutral callout) |
| Card border & radius | `#EBEBEB` / `20px` | `--color-faint-border`, `--radius-card` (inner boxes `12px`) |
| Primary ink | `#000000` | `--color-ink-black` (headings, wordmark, detail values) |
| Secondary ink | `#332F2D` | `--color-slate-ink` (body copy) |
| Muted ink | `#787574` | `--color-muted-gray` (footer, meta, detail labels) |
| Primary CTA fill / text | `#BC5633` / `#FFFFFF` | `--color-brand-primary` Terracotta, pill `9999px` |
| Status: neutral | bg `#F2F4F5` · border `#EBEBEB` · text `#332F2D` | Solid hex only |
| Status: info (brand) | bg `#FAF0EC` · border `#EBCBC0` · text `#9A4D33` | Solid hex only |
| Status: success | bg `#EEF8F3` · border `#C3DFD2` · text `#16794F` | Solid hex only |
| Status: warning | bg `#FEF9EC` · border `#F3DFB0` · text `#854D0E` | Solid hex only |
| Status: danger | bg `#FEF2F2` · border `#F2C8C8` · text `#C83232` | Solid hex only |
| Brand wordmark | `riff` (`#000000`) + `.` (`#BC5633`) | Pure HTML text, `22px`, weight `600`, tracking `-0.05em`, NO `<svg>` |
| Font stack | `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` | Web-safe geometric sans |

## Template Inventory
10 templates total (9 Brevo transactional templates in `src/lib/email/templates/` + 1 inline legacy SMTP invoice template):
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
- `src/lib/invoices/email.ts` (inline HTML via legacy `src/lib/email/mailer.ts` `sendMail`):
  - `sendInvoiceEmail(invoice: InvoiceData): Promise<{ delivered: boolean; error?: string }>` (internal `buildInvoiceEmailHtml`)

## Layout Contract
Exports from `src/lib/email/templates/layout.ts`:
- Types: `RenderedEmailTemplate`, `EmailBadgeTone`, `CalloutTone`, `EmailDetailRow`, `BaseEmailLayoutInput`, `CalloutBoxInput`
- Constants: `EMAIL_BRAND_TOKENS`, `EMAIL_FONT_STACK`
- Helpers:
  - `escapeHtml(value: string): string`
  - `safeUrl(url: string): string` (`http://`/`https://` only, else `""`)
  - `sanitizeUrl(url: string): string | null` (compat wrapper over `safeUrl`)
  - `sanitizeHeaderText(value: string): string`
  - `formatParagraphs(text: string): string`
  - `renderDetailRows(rows: Array<{ label: string; value: string }>): string`
  - `renderCalloutBox(input: CalloutBoxInput): string`
  - `getSupportEmail(override?: string): string`
  - `buildTextFooter(footerNote: string, supportEmail?: string): string`
  - `renderBaseEmailLayout(input: BaseEmailLayoutInput): string`
