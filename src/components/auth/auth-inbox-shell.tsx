import React from "react";
import Link from "next/link";
import { RiffLogo } from "@/src/components/riff-logo";

/**
 * Standalone light-mode shell shared by post-submission check-inbox pages
 * (`/verify-email` and `/password-recovery/sent`).
 */
export function AuthInboxShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="surface-canvas font-inter min-h-screen flex flex-col overflow-x-clip">
      <header className="px-4 sm:px-6 pt-5 sm:pt-7 pb-2 flex items-center justify-center shrink-0">
        <Link
          href="/"
          aria-label="Riff Home"
          className="min-h-[44px] min-w-[44px] px-2 inline-flex items-center justify-center rounded-full active:scale-[0.96] motion-reduce:active:scale-100 transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
        >
          <RiffLogo variant="orange" size="lg" priority />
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
