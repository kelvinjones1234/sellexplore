"use client";

import React, { useEffect } from "react";
import { AlertCircleIcon } from "@/src/components/icons";

export default function AdminOverviewError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin/overview] render error:", error.message);
  }, [error]);

  return (
    <div className="dash-card p-8 text-center max-w-lg mx-auto my-8">
      <div className="w-10 h-10 rounded-full bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-danger)]">
        <AlertCircleIcon className="w-5 h-5" strokeWidth={1.75} />
      </div>
      <h2 className="dash-section-title">Unable to load overview</h2>
      <p className="dash-body-sm mt-1">
        Something went wrong while gathering platform metrics. Please try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="dash-btn-primary mt-4 h-9 px-4 text-[13px]"
      >
        Try again
      </button>
    </div>
  );
}
