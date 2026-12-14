"use client";

import React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeftIcon } from "@/src/components/icons";

export type AuthVariant =
  | "signin"
  | "signup"
  | "recovery-request"
  | "recovery-reset";

interface AuthShellProps {
  variant: AuthVariant;
  children: React.ReactNode;
}

export default function AuthShell({ variant, children }: AuthShellProps) {
  const prefersReducedMotion = useReducedMotion();

  const isAuthToggle = variant === "signin" || variant === "signup";
  const isRecovery =
    variant === "recovery-request" || variant === "recovery-reset";

  const fadeProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: {
          duration: 0.32,
          ease: [0.23, 1, 0.32, 1] as const,
        },
      };

  return (
    <div className="flex-1 flex flex-col justify-center overflow-x-clip px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-28 sm:pb-32 lg:pb-12">
      <motion.div {...fadeProps} className="w-full max-w-[440px] mx-auto">
        <div className="rounded-[20px] sm:rounded-[28px] bg-white p-6 sm:p-8">
          {isAuthToggle && (
            <div
              role="navigation"
              aria-label="Switch authentication mode"
              className="pill-control p-1 grid grid-cols-2 gap-1 mb-6"
            >
              <Link
                href="/signin"
                aria-current={variant === "signin" ? "page" : undefined}
                className={`min-h-[44px] rounded-full text-[13px] tracking-[-0.015em] flex items-center justify-center active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                  variant === "signin"
                    ? "bg-[var(--color-hero-dark-orange)] text-white font-medium"
                    : "text-[var(--color-muted-gray)] hover:text-[var(--color-hero-dark-orange)] font-medium"
                }`}
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                aria-current={variant === "signup" ? "page" : undefined}
                className={`min-h-[44px] rounded-full text-[13px] tracking-[-0.015em] flex items-center justify-center active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] ${
                  variant === "signup"
                    ? "bg-[var(--color-hero-dark-orange)] text-white font-medium"
                    : "text-[var(--color-muted-gray)] hover:text-[var(--color-hero-dark-orange)] font-medium"
                }`}
              >
                Create account
              </Link>
            </div>
          )}

          {isRecovery && (
            <Link
              href="/signin"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium tracking-[-0.01em] text-[var(--color-slate-ink)]/75 hover:text-[var(--color-hero-dark-orange)] mb-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded-full py-1 pr-2"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Back to sign in</span>
            </Link>
          )}

          {children}
        </div>
      </motion.div>
    </div>
  );
}
