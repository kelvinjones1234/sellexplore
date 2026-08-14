"use client";

import Link from "next/link";
import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

import { EyeOffIcon, EyeIcon } from "../../../components/icons";
import FloatingLabelInput from "../../../components/FloatingLabelInput";
import { useToast } from "@/src/context/ToastContext";
function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        redirect: false,
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });
 
      if (result?.error) {
        showToast("Login Failed", "Invalid email or password.", "error");
      } else {
        showToast("Welcome back!", "Redirecting to dashboard...", "success");

        const callbackUrl = searchParams.get("callbackUrl");
        router.refresh(); // Crucial: updates Next.js server components with the new session

        setTimeout(() => {
          if (callbackUrl) {
            router.push(callbackUrl);
          } else {
            router.push("/dashboard");
          }
        }, 1000);
      }
    } catch (error) {
      showToast("Error", "Something went wrong. Please try again.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-8">
      <div className="text-center lg:text-left">
        <h2 className="text-2xl sm:text-3xl font-headline font-bold text-on-surface">
          Sign in
        </h2>
        <p className="text-sm text-on-surface-variant mt-2">
          Enter your details to access your vault.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 mt-8">
        <FloatingLabelInput
          type="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="Email Address"
        />

        <div className="space-y-1.5">
          <div className="flex justify-end">
            <Link
              href="/password-recovery/request"
              className="text-xs font-bold text-primary hover:text-primary-container transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <FloatingLabelInput
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary focus:outline-none transition-colors z-10"
            >
              {showPassword ? (
                <EyeOffIcon className="w-5 h-5" />
              ) : (
                <EyeIcon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-[var(--color-brand-primary)] text-on-primary px-8 py-4 rounded-full font-headline font-bold text-lg hover:-translate-y-0.5 transition-transform shadow-xl shadow-primary/20 mt-6 flex justify-center items-center gap-2 disabled:opacity-70 disabled:hover:translate-y-0"
        >
          {isLoading ? "Authenticating..." : "Sign In to Vault"}
        </button>
      </form>

      <p className="text-center text-sm text-on-surface-variant mt-8 font-body">
        Don't have an account?{" "}
        <Link
          href="/signup"
          className="font-bold text-primary hover:text-primary-container transition-colors"
        >
          Create one now
        </Link>
      </p>
    </div>
  );
}

export default function SigninPage() {
  return (
    <div className="min-h-screen flex bg-background">
      {/* Left Pane - Marketing/Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-surface-container-low overflow-hidden items-center justify-center p-12">
        <div className="absolute top-0 right-0 w-full h-full bg-linear-to-bl from-secondary/10 via-transparent to-primary/10 opacity-50"></div>

        <div className="absolute top-1/4 -right-24 w-80 h-80 bg-secondary/20 rounded-full blur-[100px] -z-10"></div>
        <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-primary/20 rounded-full blur-[80px] -z-10"></div>

        <div className="relative z-10 max-w-md text-left">
          <h1 className="text-4xl font-headline font-bold text-on-surface leading-tight mb-6">
            Welcome back to <br />
            <span className="text-gradient">smart spending.</span>
          </h1>
          <p className="text-on-surface-variant text-lg leading-relaxed mb-8">
            Access your vault, view your live allocations, and pay your bills
            instantly.
          </p>

          <div className="glass-card p-5 mt-8 w-72 transform rotate-2">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">
                Active Wallet
              </span>
              <span className="w-2 h-2 rounded-full bg-secondary"></span>
            </div>
            <h3 className="text-2xl font-headline font-bold text-on-surface">
              ₦ 450,230.00
            </h3>
          </div>
        </div>
      </div>

      {/* Right Pane - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center pt-16 p-6 sm:p-12">
        <Suspense
          fallback={
            <div className="animate-pulse">Loading secure gateway...</div>
          }
        >
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
