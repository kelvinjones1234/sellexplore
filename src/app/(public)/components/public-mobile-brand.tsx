"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RiffLogo } from "@/src/components/riff-logo";

export default function PublicMobileBrand() {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  return (
    <Link
      href="/"
      aria-label="Riff Home"
      className="min-h-[44px] min-w-[44px] px-2 inline-flex items-center justify-center rounded-full active:scale-[0.96] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
    >
      <RiffLogo variant={isLanding ? "white" : "orange"} size="md" priority />
    </Link>
  );
}
