"use client";

import React, { Suspense, useRef, useState, useSyncExternalStore } from "react";
import { getSession, signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

import {
  CheckCircle2Icon,
  EyeIcon,
  EyeOffIcon,
  Loader2Icon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import PageLoader from "@/src/components/page-loader";
import { useToast } from "@/src/context/toast-context";
import { PASSWORD_MIN_LENGTH } from "@/src/lib/auth/constants";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import {
  isValidEmail,
  normalizeEmail,
  validateFullName,
  validatePassword,
} from "@/src/lib/auth/validation";
import AuthShell from "../components/auth-shell";

const subscribeHydration = () => () => {};

interface SignupFieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
}

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const safeCallback = sanitizeCallbackUrl(searchParams.get("callbackUrl"), "");

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const isSubmittingRef = useRef(false);

  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const passwordReady =
    formData.password.length >= PASSWORD_MIN_LENGTH &&
    formData.password.trim().length > 0;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({
      ...prev,
      [name]: undefined,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    const nameCheck = validateFullName(formData.fullName);
    if (!nameCheck.valid) {
      setFieldErrors({ fullName: nameCheck.error });
      showToast("Registration Failed", nameCheck.error, "error");
      return;
    }

    const email = normalizeEmail(formData.email);
    if (!isValidEmail(email)) {
      const msg = "Enter a valid email address.";
      setFieldErrors({ email: msg });
      showToast("Registration Failed", msg, "error");
      return;
    }

    const passwordCheck = validatePassword(formData.password);
    if (!passwordCheck.valid) {
      setFieldErrors({ password: passwordCheck.error });
      showToast("Registration Failed", passwordCheck.error, "error");
      return;
    }

    let didNavigate = false;
    isSubmittingRef.current = true;
    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password: formData.password,
          full_name: nameCheck.value,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          (typeof data?.message === "string" && data.message) ||
          "Something went wrong";
        const serverFieldErrors =
          data?.fieldErrors && typeof data.fieldErrors === "object"
            ? (data.fieldErrors as Partial<SignupFieldErrors>)
            : undefined;
        if (response.status === 409) {
          const conflictMsg =
            (typeof data?.message === "string" && data.message) ||
            "An account with this email already exists.";
          setFieldErrors({
            ...serverFieldErrors,
            email: serverFieldErrors?.email || conflictMsg,
          });
        } else if (serverFieldErrors) {
          setFieldErrors(serverFieldErrors);
        }
        showToast("Registration Failed", message, "error");
        return;
      }

      const signInResult = await signIn("credentials", {
        redirect: false,
        email,
        password: formData.password,
      });

      const verificationEmailSent = data?.verificationEmailSent !== false;
      const verifyParams = new URLSearchParams();
      verifyParams.set("email", email);
      if (!verificationEmailSent) {
        verifyParams.set("sent", "0");
      }
      if (safeCallback) {
        verifyParams.set("callbackUrl", safeCallback);
      }
      const verifyHref = `/verify-email?${verifyParams.toString()}`;

      didNavigate = true;
      if (!signInResult?.error) {
        await getSession().catch(() => null);
      }
      router.replace(verifyHref);
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Something went wrong";
      showToast("Registration Failed", message, "error");
    } finally {
      if (!didNavigate) {
        isSubmittingRef.current = false;
        setIsLoading(false);
      }
    }
  };

  return (
    <div>
      <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.04em] leading-[1.16] text-[var(--color-hero-dark-orange)] text-balance">
        Create your account
      </h1>

      <form
        method="post"
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-4"
      >
        <FloatingLabelInput
          type="text"
          name="fullName"
          autoComplete="name"
          required
          disabled={isLoading}
          value={formData.fullName}
          onChange={handleChange}
          placeholder="Full Name"
          error={fieldErrors.fullName}
          className="!text-[16px] sm:!text-sm"
        />

        <FloatingLabelInput
          type="email"
          name="email"
          autoComplete="email"
          required
          disabled={isLoading}
          value={formData.email}
          onChange={handleChange}
          placeholder="Email Address"
          error={fieldErrors.email}
          className="!text-[16px] sm:!text-sm"
        />

        <div>
          <div className="relative">
            <FloatingLabelInput
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="new-password"
              required
              disabled={isLoading}
              value={formData.password}
              onChange={handleChange}
              placeholder="Secure Password"
              error={fieldErrors.password}
              className="pr-12 !text-[16px] sm:!text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isLoading}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1 top-6 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-[var(--color-muted-gray)] hover:text-[var(--color-hero-dark-orange)] active:scale-[0.96] transition-[color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--color-brand-primary)] disabled:opacity-50 cursor-pointer z-10"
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

          {/* Password readiness indicator */}
          <div className="mt-2 flex items-center justify-between gap-2 text-[12px] tracking-[-0.01em]">
            {passwordReady ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#16794f]">
                <CheckCircle2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Password strength looks good</span>
              </span>
            ) : (
              <span className="text-[var(--color-slate-ink)]/75">
                At least {PASSWORD_MIN_LENGTH} characters
              </span>
            )}
            <span className="tabular-nums text-[var(--color-muted-gray)]">
              {Math.min(formData.password.length, PASSWORD_MIN_LENGTH)}/
              {PASSWORD_MIN_LENGTH}
            </span>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isLoading || !isHydrated}
            className="btn-brand-pill w-full h-12 text-[14px] font-medium tracking-[-0.015em] hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            {isLoading ? (
              <>
                <Loader2Icon
                  className="w-4 h-4 animate-spin"
                  strokeWidth={1.75}
                />
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create free account</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SignupPage() {
  return (
    <AuthShell variant="signup">
      <Suspense
        fallback={
          <PageLoader
            message="Preparing sign up..."
            className="min-h-[300px] bg-transparent"
          />
        }
      >
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
