# Vendor Onboarding Loose Ends

## Progress
- [x] **Chunk 1 — Audit & Plan**
  - [x] Audit auth, verification, route guards, `/onboarding`, store/slug/WhatsApp, email, and first-time `/dashboard`
  - [x] Create `docs/onboarding-loose-ends.md`
- [x] **Chunk 2 — Backend Fixes (Auth, Guards, Slug/WhatsApp, Email)**
  - [x] `src/app/api/auth/verify-email/route.ts` & `src/app/api/auth/verify-email/resend/route.ts`
  - [x] `src/lib/email/verification.ts` & `src/lib/whatsapp.ts`
  - [x] `src/actions/store.actions.ts`
  - [x] `src/app/(seller)/dashboard/layout.tsx`, `src/app/(seller)/onboarding/layout.tsx`, `src/app/(seller)/dashboard/page.tsx`
- [x] **Chunk 3 — Frontend & Mobile UX Fixes**
  - [x] `src/app/(auth)/signup/signup-page.tsx`, `src/app/(auth)/signin/signin-page.tsx`, `src/app/(auth)/components/auth-shell.tsx`
  - [x] `src/app/(seller)/onboarding/page.tsx` & `src/app/(seller)/onboarding/onboarding-client.tsx`
  - [x] `src/app/(seller)/dashboard/get-started/page.tsx` & `src/app/(seller)/dashboard/get-started/components/get-started-page.tsx`
  - [x] `src/lib/seller/dashboard-overview.ts`, `src/app/(seller)/dashboard/overview/page.tsx`, & `src/app/(seller)/dashboard/components/seller-dashboard-client.tsx`
- [x] **Chunk 4 — Verification & Final Sign-off**
  - [x] Typecheck, lint, unit/integration checks, and `360px` mobile + end-to-end onboarding verification

## Frozen Onboarding Map
- **Signup & Signin UI/Pages**: `src/app/(auth)/signup/page.tsx`, `src/app/(auth)/signup/signup-page.tsx`, `src/app/(auth)/signin/page.tsx`, `src/app/(auth)/signin/signin-page.tsx`, `src/app/(auth)/components/auth-shell.tsx`, `src/app/(auth)/layout.tsx`
- **Auth & Verification APIs**: `src/app/api/auth/register/route.ts`, `src/app/api/auth/verify-email/route.ts`, `src/app/api/auth/verify-email/resend/route.ts`, `src/lib/auth/options.ts`, `src/lib/auth/redirect.ts`, `src/lib/auth/session.ts`, `src/lib/auth/cache.ts`
- **Middleware & Route Guards**: `src/proxy.ts`, `src/app/(seller)/onboarding/layout.tsx`, `src/app/(seller)/dashboard/layout.tsx`, `src/components/session-sync.tsx`
- **Onboarding UI & Store Actions**: `src/app/(seller)/onboarding/page.tsx`, `src/actions/store.actions.ts`, `src/actions/get-niche.actions.ts`, `src/actions/store-details.actions.ts`
- **Slug, WhatsApp & Platform Helpers**: `src/lib/slugs.ts`, `src/lib/whatsapp.ts`, `src/lib/platform-settings.ts`
- **Email Helpers**: `src/lib/email/verification.ts`, `src/lib/email/notifications.ts`, `src/lib/email/templates/auth.ts`
- **Dashboard First Entry**: `src/app/(seller)/dashboard/page.tsx`, `src/app/(seller)/dashboard/overview/page.tsx`, `src/app/(seller)/dashboard/components/seller-dashboard-client.tsx`, `src/app/(seller)/dashboard/components/store-action-center.tsx`, `src/lib/seller/dashboard-overview.ts`, `src/app/(seller)/dashboard/get-started/page.tsx`, `src/app/(seller)/dashboard/get-started/components/get-started-page.tsx`, `src/actions/get-started.actions.ts`

## Confirmed Loose Ends

### Backend (Chunk 2)
1. `src/app/api/auth/verify-email/route.ts` — Failure redirects to nonexistent `/login?emailVerifyError=invalid` (404; must be `/signin`), and success redirects to `/dashboard?emailVerified=1` even for pre-store users.
2. `src/lib/email/verification.ts` — Pre-store verification is silently dropped (`StoreSetupProgress` only updates if `record.user.store` exists); `createStoreAction` must seed `email_verified: true` if a consumed `EMAIL_VERIFY` `AuthActionToken` exists, and `resendVerificationEmail` must check consumed tokens too.
3. `src/app/api/auth/verify-email/resend/route.ts` — Missing IP rate-limit guard and `Retry-After` header on 429; `src/lib/email/verification.ts` counts failed `EmailLog` rows toward the resend quota.
4. `src/actions/store.actions.ts` — Welcome email (`sendWelcomeEmail`) is never triggered non-blockingly on store creation and has no send-once idempotency check (currently only runs synchronously in `consumeEmailVerificationToken`, often pre-store with `storeName: undefined`).
5. `src/actions/store.actions.ts` — Missing live slug-availability Server Action (`validateStoreSlug` + `PlatformSettings.reservedSlugs` + DB check) and missing pre-insert `nicheId` validation (raw `P2003` failure).
6. `src/actions/store.actions.ts` — Does not accept, validate, or persist a Nigerian WhatsApp number (`234...`), and `src/lib/whatsapp.ts` (`formatPhoneNumberForWhatsApp`) does not validate Nigerian numbers or normalize `+2340...` / bare 10-digit formats.
7. `src/app/(seller)/dashboard/layout.tsx` — When DB has no store while JWT still has `hasStore=true`, raw `redirect("/onboarding")` loops infinitely with `src/proxy.ts:300`; must render `<SessionSync syncAndRedirectTo="/onboarding" />`.
8. `src/app/(seller)/onboarding/layout.tsx` — Already-onboarded redirect (`user.store && session.user.hasStore`) drops `callbackUrl` and redirects admins to `/admin` instead of `/admin/overview`.
9. `src/app/(seller)/dashboard/page.tsx` — Redirect to `/dashboard/overview` forwards only `range`, stripping `?emailVerified=1` confirmation state.

### Frontend/UX (Chunk 3)
10. `src/app/(seller)/onboarding/page.tsx` — Uses undefined Material-3 classes (`bg-surface-container-low`, `text-on-surface`, `font-headline`, `border-outline`), violates solid-surface rules (`blur-[100px]`/`blur-[80px]` orbs, gradient text), and hides step progress on `360px` mobile.
11. `src/app/(seller)/onboarding/page.tsx` — Missing live `{slug}.riff.shop` preview & availability feedback, Nigerian WhatsApp input, inline field errors (toast-only), niche-fetch error/retry state, and refresh/back draft persistence.
12. `src/app/(seller)/onboarding/page.tsx` — Missing synchronous double-submit ref guard, client-side validation for niche/location selects, and `try/catch` around `await update()` (leaving `isLoading` stuck on error).
13. `src/app/(auth)/signup/signup-page.tsx` — `fieldErrors.form` (including 409 duplicate-email errors) is set in state but never rendered inline in JSX (same dead `fieldErrors.form` in `src/app/(auth)/signin/signin-page.tsx`), rapid Enter submit lacks a ref guard, and `signin-page.tsx` ignores `?emailVerifyError=invalid`.
14. `src/app/(auth)/components/auth-shell.tsx` — Desktop showcase pill uses frosted glass (`bg-white/95 backdrop-blur-md`) instead of a solid surface.
15. `src/app/(seller)/dashboard/get-started/components/get-started-page.tsx` — "Verify email" step has no resend button (trapping unverified users at 5/6); no wholesale catalog clone path alongside "Add Products"; "Join Now" marks DB without opening a community link or surfacing failures.
16. `src/app/(seller)/dashboard/get-started/components/get-started-page.tsx` — Pending rows stay horizontal on `360px` viewports (risking button/text squeeze/overflow) and page ignores `?emailVerified=1` confirmation.
17. `src/app/(seller)/dashboard/components/seller-dashboard-client.tsx` — Brand-new 0-product store shows misleading green `"In stock"` Catalog KPI badge, dead-end empty cards (no "Add first product" / "Clone wholesale catalog" CTAs), setup banner hides full checklist link, and `?emailVerified=1` is not surfaced.

## Chunk 2 Backend Contracts (for Chunk 3)
- `checkStoreSlugAction(rawInput: string)` (`src/actions/store.actions.ts`): returns `{ available: boolean; normalizedSlug: string; reason?: string }`.
- `createStoreAction(input: { storeName, slug?, description?, nicheId, location, whatsapp? })`: validates with Zod + Nigerian WhatsApp (`234...`), idempotent per user (`alreadyExisted?: boolean`), returns `{ success, message, fieldErrors?: { storeName?, slug?, nicheId?, location?, whatsapp? }, alreadyExisted?, store?: { id, store_name, slug } }`.
- `POST /api/auth/verify-email/resend` (`{}` for signed-in user or `{ email }`): IP + per-email rate-limited with `Retry-After` on 429; returns `200 { ok: true, alreadyVerified: boolean, message }` or `400/429 { error }`.
- `GET /api/auth/verify-email?token=...` (browser HTML): redirects to `/dashboard/get-started?emailVerified=1` (has store), `/onboarding?emailVerified=1` (no store), or `/signin?emailVerifyError=invalid` (invalid/expired). `/dashboard?emailVerified=1` forwards param to `/dashboard/overview?emailVerified=1`.
- Client-safe helpers: `validateNigerianWhatsApp` / `normalizeNigerianWhatsApp` (`src/lib/whatsapp.ts`), `validateStoreSlug` / `slugify` (`src/lib/slugs.ts`).

## Manual Smoke Test (3 mins)
1. **Auth guard & return path**: In an incognito window, visit `/onboarding` -> confirm redirect to `/signin?callbackUrl=%2Fonboarding`.
2. **Signup, refresh resume & slug validation (`360px` viewport)**: Open DevTools at `360×800`, sign up at `/signup`, test reserved slug (`admin`, `explore`, `api`) for inline error, enter a valid store name/slug, advance to Step 2, enter WhatsApp as `0801 234 5678` (verify `wa.me/2348012345678` preview), refresh (`F5`), and confirm all fields resume cleanly without overflow.
3. **Idempotent submit & Step 3**: Rapidly double-click **Create my store** -> confirm single store created, Step 3 renders live URL + copy/resend controls, and refreshing `/onboarding` redirects to `/dashboard/overview`.
4. **First-time dashboard & email verify**: On `/dashboard/overview`, confirm `No products` badge + dismissible setup banner (`Add first product` / `Clone from wholesaler` / `Full checklist`); on `/dashboard/get-started`, click **Resend verification email** (confirm 60s cooldown) and visit an invalid `/api/auth/verify-email?token=bad` link (confirm `/signin` banner, no 404).
5. **Admin & Brevo resilience**: Log in as admin -> confirm direct land on `/admin/overview` (never `/onboarding`); test signup/store creation with `BREVO_API_KEY` unset -> confirm onboarding completes with no broken screen.
