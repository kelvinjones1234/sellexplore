import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  getServerAuthSession,
  hasSessionCookie,
  isAdminRole,
} from "@/src/lib/auth";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import FloatingNavHeader from "./components/floating-nav-header";
import GeneralFooter from "./components/general-footer";

export default async function GeneralLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const platformSettings = await getPlatformSettings();

  if (platformSettings.maintenanceMode) {
    const hasCookie = await hasSessionCookie();
    const session = hasCookie ? await getServerAuthSession() : null;
    if (!isAdminRole(session?.user?.role)) {
      return (
        <div className="public-shell surface-canvas font-inter min-h-screen flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-[20px] bg-[var(--color-pure-white)] border border-[var(--color-faint-border)] p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[var(--color-canvas-mist)] border border-[var(--color-faint-border)] flex items-center justify-center mx-auto">
              <Image
                src="/favicon.png"
                alt={platformSettings.platformName}
                width={28}
                height={28}
                className="w-7 h-7 object-contain"
              />
            </div>
            <h1 className="text-[20px] font-semibold tracking-[-0.03em] text-[var(--color-ink-black)]">
              {platformSettings.platformName} is under maintenance
            </h1>
            <p className="text-[14px] leading-relaxed text-[var(--color-muted-gray)]">
              {platformSettings.maintenanceMessage ||
                "We are performing scheduled upgrades and will be back shortly."}
            </p>
            {platformSettings.supportEmail && (
              <p className="text-[12px] text-[var(--color-muted-gray)]">
                Need help? Contact{" "}
                <a
                  href={`mailto:${platformSettings.supportEmail}`}
                  className="font-medium text-[var(--color-brand-primary)] underline"
                >
                  {platformSettings.supportEmail}
                </a>
              </p>
            )}
            <div className="pt-2">
              <Link
                href="/signin"
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[var(--color-canvas-mist)] border border-[var(--color-faint-border)] text-[13px] font-medium text-[var(--color-ink-black)] hover:bg-[#e8eaec] transition-colors duration-150"
              >
                Admin sign in
              </Link>
            </div>
          </div>
        </div>
      );
    }
  }
  return (
    <div className="public-shell surface-canvas font-inter min-h-screen flex flex-col overflow-x-clip">
      {/* Top Utility Banner */}
      <div className="relative z-40 h-9 sm:h-10 bg-black text-white w-full px-3 flex items-center justify-center shrink-0">
        <Link
          href="/signup"
          className="inline-flex items-center gap-1.5 text-white hover:opacity-85 transition-opacity"
        >
          <span className="text-[11px] sm:text-[12px] font-normal tracking-[-0.017em] leading-[1.2]">
            Launch your free store
          </span>
          <span className="hidden sm:inline text-[10px] sm:text-[11px] tracking-[-0.017em] text-white/70">
            Live in 5 minutes
          </span>
        </Link>
      </div>

      {/* Mobile & Tablet Top Brand Logo (desktop lg+ renders logo in left floating rail) */}
      <div className="public-mobile-brand lg:hidden px-3 sm:px-6 pt-3.5 pb-1 flex items-center justify-center shrink-0">
        <Link
          href="/"
          aria-label="SellExplore Home"
          className="inline-flex items-center gap-2 rounded-full py-0.5 active:scale-[0.96] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
        >
          <Image
            src="/favicon.png"
            alt="SellExplore"
            width={28}
            height={28}
            priority
            className="w-7 h-7 object-contain shrink-0"
          />
          
        </Link>
      </div>

      {/* Responsive Floating Navigation Header + Shared Main Shell */}
      <div className="relative flex-1 lg:flex">
        <FloatingNavHeader />

        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 lg:pl-24">{children}</main>
          <GeneralFooter />
        </div>
      </div>
    </div>
  );
}
