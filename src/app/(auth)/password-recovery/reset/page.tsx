"use client";

import Link from "next/link";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import { useToast } from "@/src/context/ToastContext";
import { resetPasswordAction } from "@/src/actions/passwordRecovery.actions";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      showToast("Error", "This reset link is missing its token.", "error");
      return;
    }
    if (password.length < 8) {
      showToast("Error", "Password must be at least 8 characters.", "error");
      return;
    }
    if (password !== confirmPassword) {
      showToast("Error", "Passwords do not match.", "error");
      return;
    }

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
        showToast("Error", result.error || "Something went wrong.", "error");
      }
    } catch {
      showToast("Error", "Something went wrong. Please try again.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="w-full max-w-md space-y-6 text-center">
        <h2 className="text-2xl font-headline font-bold text-on-surface">
          Invalid link
        </h2>
        <p className="text-sm text-on-surface-variant">
          This password reset link is incomplete. Request a new one below.
        </p>
        <Link
          href="/password-recovery/request"
          className="inline-block bg-[var(--color-brand-primary)] text-on-primary px-8 py-3 rounded-full font-headline font-bold"
        >
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md space-y-8">
      <div className="text-center lg:text-left">
        <h2 className="text-2xl sm:text-3xl font-headline font-bold text-on-surface">
          Choose a new password
        </h2>
        <p className="text-sm text-on-surface-variant mt-2">
          Make sure it's at least 8 characters long.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 mt-8">
        <FloatingLabelInput
          type="password"
          name="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New Password"
        />
        <FloatingLabelInput
          type="password"
          name="confirmPassword"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm New Password"
        />

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-[var(--color-brand-primary)] text-on-primary px-8 py-4 rounded-full font-headline font-bold text-lg hover:-translate-y-0.5 transition-transform shadow-xl shadow-primary/20 mt-6 flex justify-center items-center gap-2 disabled:opacity-70 disabled:hover:translate-y-0"
        >
          {isLoading ? "Updating..." : "Reset Password"}
        </button>
      </form>

      <p className="text-center text-sm text-on-surface-variant mt-8 font-body">
        <Link
          href="/signin"
          className="font-bold text-primary hover:text-primary-container transition-colors"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}

export default function PasswordRecoveryResetPage() {
  return (
    <div className="min-h-screen flex bg-background">
      {/* Left Pane - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-surface-container-low overflow-hidden items-center justify-center p-12">
        <div className="absolute top-0 right-0 w-full h-full bg-linear-to-bl from-secondary/10 via-transparent to-primary/10 opacity-50"></div>
        <div className="absolute top-1/4 -right-24 w-80 h-80 bg-secondary/20 rounded-full blur-[100px] -z-10"></div>
        <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-primary/20 rounded-full blur-[80px] -z-10"></div>

        <div className="relative z-10 max-w-md text-left">
          <h1 className="text-4xl font-headline font-bold text-on-surface leading-tight mb-6">
            Almost there, <br />
            <span className="text-gradient">you're in control.</span>
          </h1>
          <p className="text-on-surface-variant text-lg leading-relaxed mb-8">
            Set a fresh password and get straight back to selling.
          </p>
        </div>
      </div>

      {/* Right Pane - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center pt-16 p-6 sm:p-12">
        <Suspense
          fallback={
            <div className="animate-pulse">Loading secure gateway...</div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
