// src/app/authentication/register/Main.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { EyeOffIcon, EyeIcon } from "../../../components/icons";

import FloatingLabelInput from "../../../components/FloatingLabelInput";
import { useToast } from "@/src/context/ToastContext";

export default function SignupPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          full_name: formData.fullName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
      }

      showToast(
        "Account Created!",
        "Redirecting you to onboarding...",
        "success",
      );

      setTimeout(() => {
        // Redirect to onboarding page
        router.push("/onboarding");
      }, 1500);
    } catch (err: unknown) {
      showToast(
        "Registration Failed",
        err instanceof Error ? err.message : "Something went wrong",
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left Pane - Marketing/Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-surface-container-low overflow-hidden items-center justify-center p-12">
        <div className="absolute top-0 left-0 w-full h-full bg-linear-to-br from-primary/10 via-transparent to-secondary/10 opacity-50"></div>

        <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/20 rounded-full blur-[100px] -z-10"></div>
        <div className="absolute bottom-12 -right-12 w-64 h-64 bg-secondary/20 rounded-full blur-[80px] -z-10"></div>

        <div className="relative z-10 max-w-md text-left">
          <h1 className="text-4xl font-headline font-bold text-on-surface leading-tight mb-6">
            Master your business. <br />
            <span className="text-gradient">Zero stress.</span>
          </h1>
          <p className="text-on-surface-variant text-lg leading-relaxed mb-8">
            Join thousands of sellers securely managing their stores, locking
            away funds, and tracking inventory seamlessly.
          </p>

          <div className="glass-card p-6 mt-12 w-80 transform -rotate-2">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-primary/10 dark:bg-primary/20 rounded-full flex items-center justify-center text-primary">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div>
                <p className="font-bold text-on-surface text-sm">
                  Seller Secured
                </p>
                <p className="text-xs text-on-surface-variant">
                  PCI DSS Compliant Infrastructure
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Pane - Registration Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center pt-16 p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center lg:text-left">
            <h2 className="text-2xl sm:text-3xl font-headline font-bold text-on-surface">
              Create your account
            </h2>
            <p className="text-sm text-on-surface-variant mt-2">
              Get started in less than 2 minutes.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 mt-8">
            <div className="grid grid-cols-1 gap-5">
              <FloatingLabelInput
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                placeholder="Full Name"
              />

              <FloatingLabelInput
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Email Address"
              />

              <div className="relative">
                <FloatingLabelInput
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Secure Password"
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
              className="w-full bg-[var(--color-brand-primary)] px-8 py-4 rounded-full font-headline font-bold text-lg hover:-translate-y-0.5 transition-transform shadow-xl shadow-primary/20 mt-4 disabled:opacity-70 disabled:hover:translate-y-0 flex justify-center items-center gap-2"
            >
              {isLoading ? (
                <>
                  <svg
                    className="animate-spin h-5 w-5"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Creating Account...
                </>
              ) : ( 
                "Create Account"
              )}
            </button>
          </form>

          <p className="text-center text-sm text-on-surface-variant mt-8 font-body">
            Already have an account?{" "}
            <Link
              href="/signin"
              className="font-bold text-primary hover:text-primary-container transition-colors"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
