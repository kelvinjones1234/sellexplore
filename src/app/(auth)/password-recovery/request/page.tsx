"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import { useToast } from "@/src/context/ToastContext";
import { requestPasswordRecoveryAction } from "@/src/actions/passwordRecovery.actions";

function RecoveryRequestForm() {
  const router = useRouter();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await requestPasswordRecoveryAction(email);
      if (result.success) {
        showToast(
          "Check your inbox",
          "If an account exists, we've sent a password reset link.",
          "success",
        );
        setEmail("");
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

  return (
    <div className="w-full max-w-md space-y-8">
      <div className="text-center lg:text-left">
        <h2 className="text-2xl sm:text-3xl font-headline font-bold text-on-surface">
          Forgot password?
        </h2>
        <p className="text-sm text-on-surface-variant mt-2">
          Enter your email and we'll send you a link to reset your password.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 mt-8">
        <FloatingLabelInput
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email Address"
        />

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-[var(--color-brand-primary)] text-on-primary px-8 py-4 rounded-full font-headline font-bold text-lg hover:-translate-y-0.5 transition-transform shadow-xl shadow-primary/20 mt-6 flex justify-center items-center gap-2 disabled:opacity-70 disabled:hover:translate-y-0"
        >
          {isLoading ? "Sending link..." : "Send Reset Link"}
        </button>
      </form>

      <p className="text-center text-sm text-on-surface-variant mt-8 font-body">
        Remembered it?{" "}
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

export default function PasswordRecoveryRequestPage() {
  return (
    <div className="min-h-screen flex bg-background">
      {/* Left Pane - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-surface-container-low overflow-hidden items-center justify-center p-12">
        <div className="absolute top-0 right-0 w-full h-full bg-linear-to-bl from-secondary/10 via-transparent to-primary/10 opacity-50"></div>
        <div className="absolute top-1/4 -right-24 w-80 h-80 bg-secondary/20 rounded-full blur-[100px] -z-10"></div>
        <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-primary/20 rounded-full blur-[80px] -z-10"></div>

        <div className="relative z-10 max-w-md text-left">
          <h1 className="text-4xl font-headline font-bold text-on-surface leading-tight mb-6">
            No worries, <br />
            <span className="text-gradient">we've got you.</span>
          </h1>
          <p className="text-on-surface-variant text-lg leading-relaxed mb-8">
            Request a password reset and regain access to your store
            dashboard in minutes.
          </p>
        </div>
      </div>

      {/* Right Pane - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center pt-16 p-6 sm:p-12">
        <RecoveryRequestForm />
      </div>
    </div>
  );
}
