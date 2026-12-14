"use client";

import React, {
  Suspense,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { getSession, signIn, signOut } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

import {
  AlertCircleIcon,
  CheckCircle2Icon,
  EyeIcon,
  EyeOffIcon,
  Loader2Icon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import PageLoader from "@/src/components/page-loader";
import { useToast } from "@/src/context/toast-context";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import { isAdminRole } from "@/src/lib/auth/roles";
import { normalizeEmail } from "@/src/lib/auth/validation";
import AuthShell from "../components/auth-shell";

const subscribeHydration = () => () => {};

interface SigninFieldErrors {
  email?: string;
  password?: string;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const rawCallbackParam =
    searchParams.get("callbackUrl") || searchParams.get("next");
  const safeCallback = sanitizeCallbackUrl(rawCallbackParam, "");

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<SigninFieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [verifiedBanner, setVerifiedBanner] = useState<string | null>(() =>
    searchParams.get("verified") === "1"
      ? "Email verified—sign in to start setting up your store"
      : null,
  );
  const [verifyErrorBanner, setVerifyErrorBanner] = useState<string | null>(
    () =>
      searchParams.get("emailVerifyError")
        ? "Your verification link is invalid or has expired. Sign in to request a new verification email."
        : null,
  );
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  const handledExpiredRef = useRef(false);
  const handledVerifiedRef = useRef(false);
  const handledVerifyErrorRef = useRef(false);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (searchParams.has("email") || searchParams.has("password")) {
      router.replace("/signin");
      return;
    }

    if (
      searchParams.get("verified") === "1" &&
      !handledVerifiedRef.current
    ) {
      handledVerifiedRef.current = true;
      setVerifiedBanner(
        "Email verified—sign in to start setting up your store",
      );
      const nextUrl = safeCallback
        ? `/signin?callbackUrl=${encodeURIComponent(safeCallback)}`
        : "/signin";
      router.replace(nextUrl, { scroll: false });
      return;
    }

    if (
      searchParams.get("emailVerifyError") &&
      !handledVerifyErrorRef.current
    ) {
      handledVerifyErrorRef.current = true;
      setVerifyErrorBanner(
        "Your verification link is invalid or has expired. Sign in to request a new verification email.",
      );
      const nextUrl = safeCallback
        ? `/signin?callbackUrl=${encodeURIComponent(safeCallback)}`
        : "/signin";
      router.replace(nextUrl, { scroll: false });
      return;
    }

    if (
      searchParams.get("sessionExpired") === "1" &&
      !handledExpiredRef.current
    ) {
      handledExpiredRef.current = true;
      const nextUrl = safeCallback
        ? `/signin?callbackUrl=${encodeURIComponent(safeCallback)}`
        : "/signin";
      showToast(
        "Session Expired",
        "Please sign in again to continue.",
        "error",
      );
      signOut({ redirect: false })
        .catch(() => {})
        .finally(() => {
          router.replace(nextUrl);
        });
    }
  }, [searchParams, router, showToast, safeCallback]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({
      ...prev,
      [name]: undefined,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    const submitted = new FormData(e.currentTarget);
    const email = normalizeEmail(
      formData.email || String(submitted.get("email") ?? ""),
    );
    const password =
      formData.password || String(submitted.get("password") ?? "");

    if (!email || !password) {
      setFieldErrors({
        email: !email ? "Enter your email address." : undefined,
        password: !password ? "Enter your password." : undefined,
      });
      showToast(
        "Login Failed",
        "Please enter your email and password.",
        "error",
      );
      return;
    }

    let didNavigate = false;
    isSubmittingRef.current = true;
    setFieldErrors({});
    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        redirect: false,
        email,
        password,
      });

      if (!result || result.error || !result.ok) {
        const message =
          result?.status === 429 || result?.error === "TooManyRequests"
            ? "Too many login attempts. Please wait a minute and try again."
            : result?.error === "CredentialsSignin"
              ? "Invalid email or password."
              : "Unable to reach the authentication service. Please check your connection and try again.";
        showToast("Login Failed", message, "error");
        return;
      }

      const session = await getSession();
      if (!session?.user?.id) {
        const message =
          "Your session could not be established. Please try again.";
        showToast("Login Failed", message, "error");
        return;
      }

      const callbackUrl = rawCallbackParam;

      let destination: string;
      if (isAdminRole(session.user.role)) {
        const safeAdminCallback = sanitizeCallbackUrl(
          callbackUrl,
          "/admin/overview",
        );
        destination =
          safeAdminCallback.startsWith("/admin/") &&
          safeAdminCallback !== "/admin"
            ? safeAdminCallback
            : "/admin/overview";
      } else if (!session.user.hasStore) {
        destination =
          !safeCallback ||
          safeCallback === "/onboarding" ||
          safeCallback.startsWith("/onboarding?")
            ? safeCallback || "/onboarding"
            : `/onboarding?callbackUrl=${encodeURIComponent(safeCallback)}`;
      } else {
        destination = sanitizeCallbackUrl(callbackUrl, "/dashboard");
      }

      showToast(
        "Welcome back!",
        destination.startsWith("/onboarding")
          ? "Please complete your store setup to continue."
          : destination.startsWith("/wholesale/") ||
              destination.startsWith("/clone/")
            ? "Returning you to the wholesale catalog..."
            : "Redirecting to dashboard...",
        "success",
      );

      didNavigate = true;
      router.replace(destination);
      router.refresh();
    } catch {
      const message = "Something went wrong. Please try again.";
      showToast("Error", message, "error");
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
        Welcome back
      </h1>

      {verifiedBanner && (
        <div
          role="status"
          className="mt-4 rounded-[12px] bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] pl-3.5 pr-1.5 py-2 flex items-start justify-between gap-2 text-[13px] text-[var(--dash-success)]"
        >
          <div className="flex items-start gap-2.5 min-w-0 py-1">
            <CheckCircle2Icon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">{verifiedBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setVerifiedBanner(null)}
            aria-label="Dismiss verification confirmation"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--dash-success)] hover:bg-white active:scale-[0.96] transition-[background-color,transform] duration-150 shrink-0 cursor-pointer"
          >
            <XIcon className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {verifyErrorBanner && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] pl-3.5 pr-1.5 py-2 flex items-start justify-between gap-2 text-[13px] text-[var(--dash-danger)]"
        >
          <div className="flex items-start gap-2.5 min-w-0 py-1">
            <AlertCircleIcon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">{verifyErrorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setVerifyErrorBanner(null)}
            aria-label="Dismiss verification notice"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--dash-danger)] hover:bg-white active:scale-[0.96] transition-[background-color,transform] duration-150 shrink-0 cursor-pointer"
          >
            <XIcon className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      <form
        method="post"
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-4"
      >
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
          <div className="flex justify-end mb-1.5">
            <Link
              href="/password-recovery/request"
              className="text-[12px] font-medium tracking-[-0.01em] text-[var(--color-slate-ink)]/75 hover:text-[var(--color-brand-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <FloatingLabelInput
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              required
              disabled={isLoading}
              value={formData.password}
              onChange={handleChange}
              placeholder="Password"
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
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SigninPage() {
  return (
    <AuthShell variant="signin">
      <Suspense
        fallback={
          <PageLoader
            message="Preparing sign in..."
            className="min-h-[300px] bg-transparent"
          />
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
