"use client";

import React, { Suspense, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  EyeIcon,
  EyeOffIcon,
  Loader2Icon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import PageLoader from "@/src/components/page-loader";
import { useToast } from "@/src/context/toast-context";
import { resetPasswordAction } from "@/src/actions/password-recovery.actions";
import { PASSWORD_MIN_LENGTH } from "@/src/lib/auth/constants";
import { validatePassword } from "@/src/lib/auth/validation";
import AuthShell from "@/src/app/(auth)/components/auth-shell";

const subscribeHydration = () => () => {};

interface ResetFieldErrors {
  password?: string;
  confirmPassword?: string;
  form?: string;
}

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);

  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const passwordReady =
    password.length >= PASSWORD_MIN_LENGTH && password.trim().length > 0;
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      const msg = "This reset link is missing its token.";
      setFieldErrors({ form: msg });
      showToast("Error", msg, "error");
      return;
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      setFieldErrors({ password: passwordCheck.error });
      showToast("Error", passwordCheck.error, "error");
      return;
    }

    if (password !== confirmPassword) {
      const msg = "Passwords do not match.";
      setFieldErrors({ confirmPassword: msg });
      showToast("Error", msg, "error");
      return;
    }

    setFieldErrors({});
    setIsLoading(true);
    try {
      const result = await resetPasswordAction(token, password);
      if (result.success) {
        showToast(
          "Password updated",
          "You can now sign in with your new password.",
          "success",
        );
        router.push("/signin");
      } else {
        const msg = result.error || "Something went wrong.";
        setFieldErrors({ form: msg });
        showToast("Error", msg, "error");
      }
    } catch {
      const msg = "Something went wrong. Please try again.";
      setFieldErrors({ form: msg });
      showToast("Error", msg, "error");
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="py-2 text-center">
        <div className="w-11 h-11 rounded-full bg-[#fef2f2] text-[#c83232] flex items-center justify-center mx-auto mb-4">
          <AlertCircleIcon className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.04em] leading-[1.16] text-black text-balance">
          Invalid reset link
        </h1>
        <p className="mt-2 text-[14px] font-normal tracking-[-0.015em] leading-[1.45] text-[#6e6a68] text-pretty">
          This password reset link is incomplete or has expired. Request a fresh
          link below.
        </p>
        <Link
          href="/password-recovery/request"
          className="mt-6 w-full h-12 rounded-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white shadow-[var(--shadow-brand-glow)] text-[14px] font-medium tracking-[-0.015em] inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
        >
          <span>Request a new link</span>
          <ArrowRightIcon className="w-4 h-4" strokeWidth={1.75} />
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div>
        <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.04em] leading-[1.16] text-black text-balance">
          Choose a new password
        </h1>
        <p className="mt-1.5 text-[14px] font-normal tracking-[-0.015em] leading-[1.45] text-[#6e6a68] text-pretty">
          Make sure it&apos;s at least {PASSWORD_MIN_LENGTH} characters long.
        </p>
      </div>

      {fieldErrors.form && (
        <div
          role="alert"
          className="mt-5 rounded-[14px] bg-[#fef2f2] border border-[#c83232]/20 px-3.5 py-2.5 flex items-start gap-2 text-[13px] font-medium tracking-[-0.01em] text-[#c83232]"
        >
          <AlertCircleIcon
            className="w-4 h-4 shrink-0 mt-0.5"
            strokeWidth={1.75}
          />
          <span>{fieldErrors.form}</span>
        </div>
      )}

      <form
        method="post"
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-4"
      >
        <div>
          <div className="relative">
            <FloatingLabelInput
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="new-password"
              required
              disabled={isLoading}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setFieldErrors((prev) => ({
                  ...prev,
                  password: undefined,
                  form: undefined,
                }));
              }}
              placeholder="New Password"
              error={fieldErrors.password}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isLoading}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-6 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-[#6e6a68] hover:text-black active:scale-[0.96] transition-[color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--color-brand-primary)] disabled:opacity-50 cursor-pointer z-10"
            >
              <span className="relative w-[18px] h-[18px]">
                <EyeIcon
                  aria-hidden="true"
                  strokeWidth={1.6}
                  className={`absolute inset-0 w-[18px] h-[18px] transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-opacity motion-reduce:scale-100 motion-reduce:blur-0 ${
                    showPassword
                      ? "opacity-0 scale-[0.25] blur-[4px]"
                      : "opacity-100 scale-100 blur-0"
                  }`}
                />
                <EyeOffIcon
                  aria-hidden="true"
                  strokeWidth={1.6}
                  className={`absolute inset-0 w-[18px] h-[18px] transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-opacity motion-reduce:scale-100 motion-reduce:blur-0 ${
                    showPassword
                      ? "opacity-100 scale-100 blur-0"
                      : "opacity-0 scale-[0.25] blur-[4px]"
                  }`}
                />
              </span>
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[12px] tracking-[-0.01em]">
            {passwordReady ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#16794f]">
                <CheckCircle2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Password length met</span>
              </span>
            ) : (
              <span className="text-[#6e6a68]">
                At least {PASSWORD_MIN_LENGTH} characters
              </span>
            )}
            <span className="tabular-nums text-[#787574]">
              {Math.min(password.length, PASSWORD_MIN_LENGTH)}/
              {PASSWORD_MIN_LENGTH}
            </span>
          </div>
        </div>

        <div>
          <div className="relative">
            <FloatingLabelInput
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              autoComplete="new-password"
              required
              disabled={isLoading}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                  form: undefined,
                }));
              }}
              placeholder="Confirm New Password"
              error={fieldErrors.confirmPassword}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              disabled={isLoading}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              aria-pressed={showConfirmPassword}
              className="absolute right-1.5 top-6 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-[#6e6a68] hover:text-black active:scale-[0.96] transition-[color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--color-brand-primary)] disabled:opacity-50 cursor-pointer z-10"
            >
              <span className="relative w-[18px] h-[18px]">
                <EyeIcon
                  aria-hidden="true"
                  strokeWidth={1.6}
                  className={`absolute inset-0 w-[18px] h-[18px] transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-opacity motion-reduce:scale-100 motion-reduce:blur-0 ${
                    showConfirmPassword
                      ? "opacity-0 scale-[0.25] blur-[4px]"
                      : "opacity-100 scale-100 blur-0"
                  }`}
                />
                <EyeOffIcon
                  aria-hidden="true"
                  strokeWidth={1.6}
                  className={`absolute inset-0 w-[18px] h-[18px] transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-opacity motion-reduce:scale-100 motion-reduce:blur-0 ${
                    showConfirmPassword
                      ? "opacity-100 scale-100 blur-0"
                      : "opacity-0 scale-[0.25] blur-[4px]"
                  }`}
                />
              </span>
            </button>
          </div>
          {!fieldErrors.confirmPassword && passwordsMatch && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium tracking-[-0.01em] text-[#16794f]">
              <CheckCircle2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Passwords match</span>
            </p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isLoading || !isHydrated}
            className="w-full h-12 rounded-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white shadow-[var(--shadow-brand-glow)] text-[14px] font-medium tracking-[-0.015em] inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            {isLoading ? (
              <>
                <Loader2Icon
                  className="w-4 h-4 animate-spin"
                  strokeWidth={1.75}
                />
                <span>Updating password...</span>
              </>
            ) : (
              <>
                <span>Reset password</span>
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

export default function PasswordRecoveryResetPage() {
  return (
    <AuthShell variant="recovery-reset">
      <Suspense
        fallback={
          <PageLoader
            message="Verifying reset link..."
            className="min-h-[260px] bg-transparent"
          />
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
