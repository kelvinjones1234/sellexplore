# Clickable-Link Signup Email Verification -> Immediate Onboarding

> Scope: Clickable verification link ONLY (no 6-digit OTP). Verified users enter `/onboarding` immediately.

## Key Repo Paths
- **Signup**: `src/app/api/auth/register/route.ts`, `src/app/(auth)/signup/signup-page.tsx`
- **Session / Auth**: `src/lib/auth/session.ts`, `src/lib/auth/options.ts`, `src/lib/auth/cache.ts`, `src/types/next-auth.d.ts`, `src/proxy.ts`
- **Guards**: `src/app/(seller)/onboarding/page.tsx`, `src/app/(seller)/dashboard/layout.tsx`, `src/actions/store.actions.ts`
- **Brevo Mailer**: `src/lib/email/index.ts`, `src/lib/email/providers/brevo.ts`, `src/lib/email/notifications.ts`, `src/lib/email/templates/auth.ts`
- **Verification Core & Actions**: `src/lib/auth/email-verification.ts`, `src/actions/email-verification.actions.ts`, `src/app/api/auth/verify-email/route.ts`, `src/app/api/auth/verify-email/resend/route.ts`

## Chunk 1 — Schema, Brevo Template, Verification Logic, Server Actions & Guards [x]
- [x] `prisma/schema.prisma` + `prisma/migrations/20261214200000_add_user_email_verified_at/migration.sql` (`User.emailVerifiedAt`, `AuthActionToken.email`, zero `DROP`) + `prisma generate`
- [x] `src/lib/email/templates/auth.ts` — subject `"Confirm your email to start setting up your Riff store"`, solid-surface CTA (`Verify email & start setup`), copyable fallback URL, 24h expiry, no token/URL logging
- [x] `src/lib/auth/email-verification.ts` — `issueEmailVerificationLink`, `verifyEmailVerificationToken`, `resendEmailVerificationLink` (60s cooldown + 3/hr/email)
- [x] `src/actions/email-verification.actions.ts` — `verifyEmailTokenAction`, `resendVerificationLinkAction` (POST / Server Actions only)
- [x] `src/app/api/auth/verify-email/route.ts` & `resend/route.ts` — GET redirects to `/verify-email` without consuming; POST delegates
- [x] `src/lib/auth/session.ts`, `options.ts`, `cache.ts`, `next-auth.d.ts`, `proxy.ts` — `emailVerified` claim, `issueServerSessionCookieForUser`, `isUserEmailVerified`, verified seller guard
- [x] `src/app/api/auth/register/route.ts` & `src/app/(auth)/signup/signup-page.tsx` — non-blocking verification send + redirect `/verify-email`
- [x] `src/app/(seller)/onboarding/page.tsx`, `src/app/(seller)/dashboard/layout.tsx`, `src/actions/store.actions.ts` — DAL & server guards (never blocks `/admin` or verified users)

## Chunk 2 — `/verify-email` UI & End-to-End UX [x]
- [x] `src/app/verify-email/page.tsx` & client view — check-inbox state, POST-triggered link verification (`verifyEmailTokenAction`), resend button w/ 60s countdown (`resendVerificationLinkAction`), invalid/expired recovery
- [x] `src/app/(auth)/signin/signin-page.tsx` — handle `?verified=1` confirmation banner & callback redirect
- [x] Clean up any redundant post-onboarding email verify prompts in `/onboarding`
- [x] Post-signup confirmation screen polish — removed signup success toast, added `riff_pending_verify_email` HttpOnly cookie fallback, and styled `/verify-email` as a minimal landing-page-matched card

## Chunk 1 Action & Helper Signatures
- `issueEmailVerificationLink(userId: string, email: string, options?: { recipientName?: string; source?: string }): Promise<SendEmailResult>` (`src/lib/auth/email-verification.ts`)
- `verifyEmailTokenAction(rawToken: string): Promise<{ ok: true; redirectTo: string; alreadyVerified?: boolean } | { ok: false; reason: "INVALID" | "EXPIRED"; email?: string }>` (`src/actions/email-verification.actions.ts`)
- `resendVerificationLinkAction(input?: { email?: string }): Promise<{ ok: true; message: string; alreadyVerified?: boolean; cooldownSeconds?: number } | { ok: false; error: string; rateLimited?: boolean; retryAfterSeconds?: number }>` (`src/actions/email-verification.actions.ts`)
- `issueServerSessionCookieForUser(userId: string): Promise<boolean>` (`src/lib/auth/session.ts`)
- `isUserEmailVerified(userId: string): Promise<boolean>` (`src/lib/auth/session.ts`)
