"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  Loader2Icon,
  MailIcon,
} from "@/src/components/icons";
import {
  resendVerificationLinkAction,
  verifyEmailTokenAction,
} from "@/src/actions/email-verification.actions";
import { useToast } from "@/src/context/toast-context";
import { isValidEmail, normalizeEmail } from "@/src/lib/auth/validation";

interface VerifyEmailClientProps {
  token?: string;
  initialEmail?: string;
  initialSendFailed?: boolean;
  initialCooldownSeconds?: number;
  hasActiveSession?: boolean;
  safeCallback?: string;
}

type VerifyStatus = "verifying" | "error" | "inbox";

function buildOnboardingDestination(safeCallback?: string): string {
  if (!safeCallback) return "/onboarding";
  if (
    safeCallback === "/onboarding" ||
    safeCallback.startsWith("/onboarding?")
  ) {
    return safeCallback;
  }
  return `/onboarding?callbackUrl=${encodeURIComponent(safeCallback)}`;
}

function VerifyShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="surface-canvas font-inter min-h-screen flex flex-col overflow-x-clip">
      <header className="px-4 sm:px-6 pt-5 sm:pt-7 pb-2 flex items-center justify-center shrink-0">
        <Link
          href="/"
          aria-label="Riff Home"
          className="min-h-[44px] px-2 inline-flex items-center gap-2 rounded-full active:scale-[0.96] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
        >
          <Image
            src="/favicon.png"
            alt="Riff"
            width={28}
            height={28}
            priority
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="text-[19px] font-semibold tracking-[-0.04em] leading-none text-[var(--color-hero-dark-orange)]">
            Riff<span className="text-[var(--color-brand-primary)]">.</span>
          </span>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-[460px] rounded-[20px] sm:rounded-[28px] bg-[var(--color-pure-white)] p-6 sm:p-8 min-w-0">
          {children}
        </div>
      </main>
    </div>
  );
}

export default function VerifyEmailClient({
  token,
  initialEmail = "",
  initialSendFailed = false,
  initialCooldownSeconds = 0,
  hasActiveSession = false,
  safeCallback = "",
}: VerifyEmailClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [status, setStatus] = useState<VerifyStatus>(() =>
    token ? "verifying" : "inbox",
  );
  const [errorReason, setErrorReason] = useState<"INVALID" | "EXPIRED" | null>(
    null,
  );
  const [emailInput, setEmailInput] = useState(() => initialEmail);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [cooldown, setCooldown] = useState(() =>
    initialCooldownSeconds > 0 ? initialCooldownSeconds : 0,
  );
  const [isResending, setIsResending] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sendFailedNotice, setSendFailedNotice] = useState(initialSendFailed);

  const mountedRef = useRef(true);
  const verifiedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!token || verifiedTokenRef.current === token) {
      return;
    }
    verifiedTokenRef.current = token;

    void (async () => {
      try {
        const result = await verifyEmailTokenAction(token);
        if (!mountedRef.current) return;

        if (result.ok) {
          showToast("Email verification successful", undefined, "success");
          const destination =
            safeCallback &&
            result.redirectTo === "/onboarding" &&
            safeCallback !== "/onboarding" &&
            !safeCallback.startsWith("/onboarding?")
              ? buildOnboardingDestination(safeCallback)
              : result.redirectTo;
          router.replace(destination);
          return;
        }

        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", "/verify-email");
        }

        setErrorReason(result.reason);
        setStatus("error");
        if (result.email) {
          const recoveredEmail = normalizeEmail(result.email);
          setEmailInput((prev) => prev || recoveredEmail);
        }
      } catch {
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", "/verify-email");
        }
        if (!mountedRef.current) return;
        setErrorReason("INVALID");
        setStatus("error");
      }
    })();
  }, [token, router, safeCallback, showToast]);

  const isCoolingDown = cooldown > 0;
  useEffect(() => {
    if (!isCoolingDown) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isCoolingDown]);

  const needsManualEmailInput =
    status === "error" || (!hasActiveSession && !initialEmail);

  const handleResend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isResending || cooldown > 0) return;

    setFeedbackMessage(null);
    setErrorMessage(null);
    setEmailError(undefined);

    let payload: { email?: string } = {};

    if (needsManualEmailInput) {
      const normalized = normalizeEmail(emailInput);
      if (!normalized || !isValidEmail(normalized)) {
        setEmailError("Enter a valid email address.");
        return;
      }
      payload = { email: normalized };
    } else if (initialEmail) {
      payload = { email: initialEmail };
    }

    setIsResending(true);

    try {
      const res = await resendVerificationLinkAction(payload);
      if (!mountedRef.current) return;

      if (res.ok && res.alreadyVerified) {
        const destination = buildOnboardingDestination(safeCallback);
        router.replace(destination);
        return;
      }

      if (res.ok) {
        setSendFailedNotice(false);
        setFeedbackMessage(res.message);
        setCooldown(res.cooldownSeconds ?? 60);
        return;
      }

      setErrorMessage(res.error);
      if (res.retryAfterSeconds && res.retryAfterSeconds > 0) {
        setCooldown(res.retryAfterSeconds);
      }
    } catch {
      if (!mountedRef.current) return;
      setErrorMessage(
        "Unable to send verification link right now. Please try again.",
      );
    } finally {
      if (mountedRef.current) {
        setIsResending(false);
      }
    }
  };

  if (status === "verifying") {
    return (
      <VerifyShell>
        <div
          role="status"
          aria-live="polite"
          className="text-center py-4 space-y-4 min-w-0"
        >
          <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center border bg-[var(--color-canvas-mist)] border-[var(--color-faint-border)] text-[var(--color-brand-primary)]">
            <Loader2Icon
              className="w-6 h-6 animate-spin motion-reduce:animate-none"
              strokeWidth={1.9}
            />
          </div>

          <div className="space-y-1.5 min-w-0">
            <h1 className="type-heading-lg text-[var(--color-hero-dark-orange)]">
              Verifying your email...
            </h1>
            <p className="type-body text-[var(--color-muted-gray)]">
              Taking you straight to store setup.
            </p>
          </div>
        </div>
      </VerifyShell>
    );
  }

  if (status === "error") {
    const isExpired = errorReason === "EXPIRED";
    return (
      <VerifyShell>
        <div className="space-y-5 min-w-0">
          <div className="space-y-3 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[var(--dash-danger-soft)] border border-[#f2c8c8] text-[var(--dash-danger)] flex items-center justify-center">
              <AlertCircleIcon className="w-5 h-5" strokeWidth={1.8} />
            </div>

            <div className="space-y-1.5 min-w-0">
              <h1 className="type-heading-lg text-[var(--color-hero-dark-orange)]">
                {isExpired
                  ? "Verification link expired"
                  : "Link expired or already used"}
              </h1>
              <p className="type-body text-[var(--color-muted-gray)]">
                This verification link has expired or was already used. Enter
                your email below to receive a fresh link.
              </p>
            </div>
          </div>

          {feedbackMessage && (
            <div
              role="status"
              className="rounded-[12px] bg-[var(--dash-success-soft)] border border-[#c3dfd2] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-success)]"
            >
              <CheckCircle2Icon
                className="w-4 h-4 shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <span className="min-w-0 leading-[1.4]">{feedbackMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-[12px] bg-[var(--dash-danger-soft)] border border-[#f2c8c8] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-danger)]"
            >
              <AlertCircleIcon
                className="w-4 h-4 shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <span className="min-w-0 leading-[1.4]">{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleResend} noValidate className="space-y-4">
            <FloatingLabelInput
              type="email"
              name="email"
              autoComplete="email"
              required
              disabled={isResending}
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                setEmailError(undefined);
              }}
              placeholder="Email Address"
              error={emailError}
              className="!text-[16px] sm:!text-sm"
            />

            <button
              type="submit"
              disabled={isResending || cooldown > 0}
              className="btn-brand-pill w-full min-h-[48px] px-5 type-body font-medium hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
            >
              {isResending ? (
                <>
                  <Loader2Icon
                    className="w-4 h-4 animate-spin motion-reduce:animate-none"
                    strokeWidth={1.75}
                  />
                  <span>Sending link...</span>
                </>
              ) : cooldown > 0 ? (
                <span>
                  Send a new link in{" "}
                  <span className="tabular-nums">{cooldown}s</span>
                </span>
              ) : (
                <span>Send a new link</span>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-[var(--color-faint-border)] flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link
              href="/signin"
              className="min-h-[44px] px-2 inline-flex items-center text-[13px] font-medium text-[var(--color-slate-ink)] hover:text-[var(--color-brand-primary)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded-full"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </VerifyShell>
    );
  }

  return (
    <VerifyShell>
      <div className="space-y-5 min-w-0">
        <div className="space-y-3 min-w-0">
          <div className="space-y-2 min-w-0">
            <h1 className="type-heading-lg text-[var(--color-hero-dark-orange)]">
              Check your inbox
            </h1>

            {initialEmail ? (
              <p className="type-body text-[var(--color-slate-ink)]">
                A verification link has been sent to{" "} <br/>
                <span className="font-semibold text-[var(--color-ink-black)] break-all">
                  {initialEmail}
                </span>
                . Go to your inbox and click the link to continue.
              </p>
            ) : (
              <p className="type-body text-[var(--color-slate-ink)]">
                Enter your email below to receive a verification link and
                continue setting up your store.
              </p>
            )}

            <p className="type-body-sm text-[var(--color-muted-gray)] text-pretty">
              If it doesn&apos;t arrive within a minute, check your Spam or
              Promotions folder.
            </p>
          </div>
        </div>

        {sendFailedNotice && (
          <div
            role="alert"
            className="rounded-[12px] bg-[var(--dash-danger-soft)] border border-[#f2c8c8] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-danger)]"
          >
            <AlertCircleIcon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">
              We couldn&apos;t deliver the first email automatically. Use the
              button below to request a new verification link.
            </span>
          </div>
        )}

        {feedbackMessage && (
          <div
            role="status"
            className="rounded-[12px] bg-[var(--dash-success-soft)] border border-[#c3dfd2] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-success)]"
          >
            <CheckCircle2Icon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">{feedbackMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[12px] bg-[var(--dash-danger-soft)] border border-[#f2c8c8] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-danger)]"
          >
            <AlertCircleIcon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleResend} noValidate className="space-y-3">
          {needsManualEmailInput && (
            <FloatingLabelInput
              type="email"
              name="email"
              autoComplete="email"
              required
              disabled={isResending}
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                setEmailError(undefined);
              }}
              placeholder="Email Address"
              error={emailError}
              className="!text-[16px] sm:!text-sm"
            />
          )}

          <button
            type="submit"
            disabled={isResending || cooldown > 0}
            className="btn-brand-pill w-full min-h-[48px] px-5 type-body font-medium hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            {isResending ? (
              <>
                <Loader2Icon
                  className="w-4 h-4 animate-spin motion-reduce:animate-none"
                  strokeWidth={1.75}
                />
                <span>Sending link...</span>
              </>
            ) : cooldown > 0 ? (
              <span>
                Resend verification link in{" "}
                <span className="tabular-nums">{cooldown}s</span>
              </span>
            ) : (
              <span>Resend verification link</span>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-[var(--color-faint-border)] flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link
            href="/signup"
            className="min-h-[44px] px-2 inline-flex items-center text-[13px] font-medium text-[var(--color-slate-ink)] hover:text-[var(--color-brand-primary)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded-full"
          >
            Wrong email? Sign up again
          </Link>
          <Link
            href="/signin"
            className="min-h-[44px] px-2 inline-flex items-center text-[13px] font-medium text-[var(--color-muted-gray)] hover:text-[var(--color-slate-ink)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded-full"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </VerifyShell>
  );
}
