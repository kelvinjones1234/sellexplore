"use client";

import React from "react";
import { AlertTriangleIcon, ShieldCheckIcon } from "@/src/components/icons";
import type { StarterCapProgress } from "@/src/lib/payments/paystack/split-math";
import { formatNgn } from "./payments-format";

interface StarterCapBannerProps {
  starterCap: {
    processedNgn: number;
    capNgn: number;
    progress: StarterCapProgress;
  };
}

export default function StarterCapBanner({
  starterCap,
}: StarterCapBannerProps) {
  if (!Number.isFinite(starterCap.capNgn) || starterCap.capNgn <= 0) {
    return null;
  }

  const { processedNgn, capNgn, progress } = starterCap;
  const clampedPct = Math.min(100, Math.max(0, progress.usedPct));
  const isCritical =
    progress.alertLevel === "CRITICAL_80" || progress.alertLevel === "CAPPED";
  const isWarn = progress.alertLevel === "WARN_50";

  const surfaceClasses = isCritical
    ? "bg-[#fdeeee] border-[#f3c2be]"
    : isWarn
      ? "bg-[#fdf6e7] border-[#ebd5a7]"
      : "bg-[#ffffff] border-[#ebebeb]";

  const badgeClasses = isCritical
    ? "bg-[#c83232] text-[#ffffff]"
    : isWarn
      ? "bg-[#854d0e] text-[#ffffff]"
      : "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]";

  const barFillClass = isCritical
    ? "bg-[#c83232]"
    : isWarn
      ? "bg-[#b45309]"
      : "bg-[#16794f]";

  const badgeLabel =
    progress.alertLevel === "CAPPED"
      ? "Cap Reached"
      : isCritical
        ? "80%+ Urgent"
        : isWarn
          ? "50%+ Warning"
          : "Starter Tier Healthy";

  const guidanceMessage = isCritical
    ? "Urgent: Upgrade Paystack to Registered Business before cap pauses checkout"
    : isWarn
      ? "Start CAC registration soon"
      : "Starter Business limit active — upgrade PAYSTACK_STARTER_CAP_NGN=0 once CAC is verified.";

  return (
    <section
      aria-label="Paystack Starter ₦8M Cap Monitor"
      className={`rounded-[16px] border p-4 sm:p-5 space-y-3 min-w-0 ${surfaceClasses}`}
    >
      <div className="flex items-start justify-between gap-2.5 flex-wrap min-w-0">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div
            className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
              isCritical
                ? "bg-[#ffffff] border border-[#f3c2be] text-[#c83232]"
                : isWarn
                  ? "bg-[#ffffff] border border-[#ebd5a7] text-[#854d0e]"
                  : "bg-[#f8f9fa] border border-[#ebebeb] text-[#16794f]"
            }`}
          >
            {isCritical || isWarn ? (
              <AlertTriangleIcon className="w-4.5 h-4.5" strokeWidth={1.75} />
            ) : (
              <ShieldCheckIcon className="w-4.5 h-4.5" strokeWidth={1.75} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] text-[#0f0e0d]">
              Paystack Starter Cap Monitor
            </h2>
            <p
              className={`text-[12.5px] mt-0.5 leading-[1.4] ${
                isCritical
                  ? "font-semibold text-[#b42318]"
                  : isWarn
                    ? "font-semibold text-[#854d0e]"
                    : "text-[#6e6a68]"
              }`}
            >
              {guidanceMessage}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 tabular-nums ${badgeClasses}`}
        >
          {badgeLabel} · {progress.usedPct.toFixed(1)}%
        </span>
      </div>

      {/* Solid progress bar */}
      <div
        role="progressbar"
        aria-valuenow={Math.round(clampedPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Paystack Starter cap utilization"
        className="w-full h-2.5 rounded-full bg-[#eceff1] overflow-hidden border border-[#e2e5e8]"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${barFillClass}`}
          style={{ width: `${clampedPct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap text-[12px] tabular-nums">
        <span className="text-[#332f2d] font-medium">
          Collected:{" "}
          <span className="font-semibold text-[#0f0e0d]">
            {formatNgn(processedNgn)}
          </span>{" "}
          <span className="text-[#6e6a68]">of {formatNgn(capNgn)}</span>
        </span>
        <span className="text-[#6e6a68]">
          Remaining headroom:{" "}
          <span className="font-semibold text-[#0f0e0d]">
            {progress.remainingNgn !== null
              ? formatNgn(progress.remainingNgn)
              : "Uncapped"}
          </span>
        </span>
      </div>
    </section>
  );
}
