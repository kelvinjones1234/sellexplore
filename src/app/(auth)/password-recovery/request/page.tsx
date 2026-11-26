"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  AlertCircleIcon,
  ArrowRightIcon,
  Loader2Icon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { useToast } from "@/src/context/toast-context";
import { requestPasswordRecoveryAction } from "@/src/actions/password-recovery.actions";
import { isValidEmail, normalizeEmail } from "@/src/lib/auth/validation";
import AuthShell from "@/src/app/(auth)/components/auth-shell";

function RecoveryRequestForm() {
  const router = useRouter();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) {
      const msg = "Enter a valid email address.";
      setFieldError(msg);
      showToast("Invalid Email", msg, "error");
      return;
    }

    setFieldError(undefined);
    setFormError(undefined);
    setIsLoading(true);

    try {
      const result = await requestPasswordRecoveryAction(normalized);
      if (result.success) {
        showToast(
          "Check your inbox",
          "If an account exists, we've sent a password reset link.",
          "success",
        );
        setEmail("");
        router.push("/signin");
      } else {
        const msg = result.error || "Something went wrong.";
        setFormError(msg);
        showToast("Error", msg, "error");
      }
    } catch {
      const msg = "Something went wrong. Please try again.";
      setFormError(msg);
      showToast("Error", msg, "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <div>
        <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.04em] leading-[1.16] text-black text-balance">
          Reset your password
        </h1>
        <p className="mt-1.5 text-[14px] font-normal tracking-[-0.015em] leading-[1.45] text-[#6e6a68] text-pretty">
          Enter your email and we&apos;ll send a link to choose a new password.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-5 rounded-[14px] bg-[#fef2f2] border border-[#c83232]/20 px-3.5 py-2.5 flex items-start gap-2 text-[13px] font-medium tracking-[-0.01em] text-[#c83232]"
        >
          <AlertCircleIcon
            className="w-4 h-4 shrink-0 mt-0.5"
            strokeWidth={1.75}
          />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div>
          <FloatingLabelInput
            type="email"
            name="email"
            autoComplete="email"
            required
            disabled={isLoading}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldError(undefined);
              setFormError(undefined);
            }}
            placeholder="Email Address"
            error={fieldError}
          />
          {!fieldError && (
            <p className="mt-1.5 text-[12px] tracking-[-0.01em] text-[#6e6a68]">
              We&apos;ll send a single-use reset link valid for 1 hour.
            </p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 rounded-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white shadow-[var(--shadow-brand-glow)] text-[14px] font-medium tracking-[-0.015em] inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            {isLoading ? (
              <>
                <Loader2Icon
                  className="w-4 h-4 animate-spin"
                  strokeWidth={1.75}
                />
                <span>Sending reset link...</span>
              </>
            ) : (
              <>
                <span>Send reset link</span>
                <ArrowRightIcon className="w-4 h-4" strokeWidth={1.75} />
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-6 pt-5 border-t border-[#ebebeb] text-center">
        <p className="text-[13px] font-normal tracking-[-0.01em] text-[#6e6a68]">
          Remembered your password?{" "}
          <Link
            href="/signin"
            className="font-medium text-black hover:text-[var(--color-brand-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function PasswordRecoveryRequestPage() {
  return (
    <AuthShell variant="recovery-request">
      <RecoveryRequestForm />
    </AuthShell>
  );
}
