"use client";

import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  XIcon,
} from "@/src/components/icons";
import {
  useStorefrontCheckout,
  type CheckoutToast as CheckoutToastItem,
  type CheckoutToastVariant,
} from "@/src/components/checkout/StorefrontCheckoutProvider";
import {
  CHECKOUT_FONT_FAMILY,
  CHECKOUT_MOTION_EASE,
} from "@/src/components/checkout/checkout-ui-utils";

export interface CheckoutToastProps {
  className?: string;
}

const TOAST_STYLES: Record<
  CheckoutToastVariant,
  {
    container: string;
    iconColor: string;
    dismissHover: string;
  }
> = {
  success: {
    container: "bg-[#FFFFFF] text-[#111827] border-[#A7F3D0]",
    iconColor: "text-[#047857]",
    dismissHover: "text-[#71717A] hover:bg-[#F4F5F7] hover:text-[#111827]",
  },
  warning: {
    container: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    iconColor: "text-[#B45309]",
    dismissHover: "text-[#92400E] hover:bg-[#FDE68A]",
  },
  error: {
    container: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
    iconColor: "text-[#DC2626]",
    dismissHover: "text-[#DC2626] hover:bg-[#FECACA]",
  },
};

function ToastStatusIcon({ variant }: { variant: CheckoutToastVariant }) {
  const iconClass = `w-5 h-5 shrink-0 ${TOAST_STYLES[variant].iconColor}`;
  if (variant === "warning") {
    return <AlertTriangleIcon className={iconClass} />;
  }
  if (variant === "error") {
    return <AlertCircleIcon className={iconClass} />;
  }
  return <CheckCircle2Icon className={iconClass} />;
}

export function CheckoutToast({ className }: CheckoutToastProps) {
  const { toasts, dismissToast } = useStorefrontCheckout();
  const prefersReducedMotion = useReducedMotion();

  const itemInitial = prefersReducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: 12, scale: 0.96 };
  const itemAnimate = prefersReducedMotion
    ? { opacity: 1, transition: { duration: 0.14 } }
    : {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.2, ease: CHECKOUT_MOTION_EASE },
      };
  const itemExit = prefersReducedMotion
    ? { opacity: 0, transition: { duration: 0.1 } }
    : {
        opacity: 0,
        y: 8,
        scale: 0.97,
        transition: { duration: 0.14, ease: CHECKOUT_MOTION_EASE },
      };

  const wrapperClass = [
    "fixed inset-x-0 bottom-4 z-[80] pointer-events-none px-3 pb-[env(safe-area-inset-bottom)] flex flex-col items-center gap-2",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClass}>
      <AnimatePresence initial={false}>
        {toasts.map((toast: CheckoutToastItem) => {
          const styles = TOAST_STYLES[toast.variant];
          const isError = toast.variant === "error";

          return (
            <motion.div
              key={toast.id}
              role={isError ? "alert" : "status"}
              aria-live={isError ? "assertive" : "polite"}
              initial={itemInitial}
              animate={itemAnimate}
              exit={itemExit}
              style={{ fontFamily: CHECKOUT_FONT_FAMILY }}
              className={`pointer-events-auto w-full max-w-sm min-w-0 flex items-center gap-2.5 pl-3.5 pr-2 py-2 rounded-2xl border antialiased ${styles.container}`}
            >
              <ToastStatusIcon variant={toast.variant} />

              <p className="flex-1 min-w-0 text-[13px] font-medium leading-snug truncate">
                {toast.message}
              </p>

              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismissToast(toast.id);
                  }}
                  className="h-9 px-3.5 shrink-0 inline-flex items-center justify-center rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] text-[12px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
                >
                  {toast.action.label}
                </button>
              )}

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className={`h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-xl active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] ${styles.dismissHover}`}
              >
                <XIcon className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
