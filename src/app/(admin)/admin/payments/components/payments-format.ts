import { buildWhatsAppShareUrl } from "@/src/lib/whatsapp";
import type { StoreSubscriptionStatusValue } from "@/src/lib/payments/bachs/subscriptions.service";
import type { OrderPaymentAttemptStatusValue } from "@/src/lib/payments/paystack/orders.service";

export function formatNgn(amount: number | string): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "₦0.00";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function formatLagosDateShort(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatLagosDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDisputeDeadline(
  iso: string | null,
  referenceIso?: string | null,
): {
  countdown: string;
  lagosTime: string;
  overdue: boolean;
} {
  if (!iso) {
    return {
      countdown: "16h SLA window",
      lagosTime: "No deadline recorded",
      overdue: false,
    };
  }
  const deadlineMs = new Date(iso).getTime();
  if (Number.isNaN(deadlineMs)) {
    return {
      countdown: "16h SLA window",
      lagosTime: "Invalid deadline",
      overdue: false,
    };
  }
  const nowMs = referenceIso ? new Date(referenceIso).getTime() : Date.now();
  const safeNowMs = Number.isNaN(nowMs) ? Date.now() : nowMs;
  const diffMs = deadlineMs - safeNowMs;
  const lagosTime = formatLagosDateTime(iso);

  if (diffMs <= 0) {
    const overdueHrs = Math.max(1, Math.ceil(Math.abs(diffMs) / 3_600_000));
    return {
      countdown: `Overdue by ${overdueHrs}h`,
      lagosTime,
      overdue: true,
    };
  }

  const totalMins = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return {
    countdown: hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`,
    lagosTime,
    overdue: false,
  };
}

export function buildFounderWhatsAppLink(
  phone: string | null | undefined,
  message: string,
): string | null {
  const clean = phone?.trim();
  if (!clean) return null;
  const digits = clean.replace(/\D/g, "");
  if (digits.length < 7) return null;
  return buildWhatsAppShareUrl(clean, message);
}

export function getSubscriptionStatusBadge(
  status: StoreSubscriptionStatusValue,
  cancelAtPeriodEnd: boolean,
): { label: string; classes: string } {
  if (status === "ACTIVE" && cancelAtPeriodEnd) {
    return {
      label: "Canceling",
      classes: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
    };
  }
  switch (status) {
    case "ACTIVE":
      return {
        label: "Active",
        classes: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
      };
    case "TRIALING":
      return {
        label: "Trialing",
        classes: "bg-[#eef4fb] text-[#1d4ed8] border border-[#bfd5f2]",
      };
    case "PAST_DUE":
      return {
        label: "Past Due",
        classes: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
      };
    case "UNPAID":
      return {
        label: "Unpaid",
        classes: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
      };
    case "CANCELED":
      return {
        label: "Canceled",
        classes: "bg-[#f2f4f5] text-[#6e6a68] border border-[#d9d9d9]",
      };
  }
}

export function getAttemptStatusBadge(
  status: OrderPaymentAttemptStatusValue,
): { label: string; classes: string } {
  switch (status) {
    case "SUCCEEDED":
      return {
        label: "Paid",
        classes: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
      };
    case "DISPUTED":
      return {
        label: "Disputed",
        classes: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
      };
    case "REFUND_PENDING":
      return {
        label: "Refund Pending",
        classes: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
      };
    case "REFUNDED":
      return {
        label: "Refunded",
        classes: "bg-[#f2f4f5] text-[#332f2d] border border-[#d9d9d9]",
      };
    case "FAILED":
    case "ABANDONED":
      return {
        label: status === "FAILED" ? "Failed" : "Abandoned",
        classes: "bg-[#f2f4f5] text-[#6e6a68] border border-[#d9d9d9]",
      };
    default:
      return {
        label: "Pending",
        classes: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
      };
  }
}

export function getWebhookStatusBadge(
  status: "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED",
): { label: string; classes: string } {
  switch (status) {
    case "PROCESSED":
      return {
        label: "Processed",
        classes: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
      };
    case "FAILED":
      return {
        label: "Failed",
        classes: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
      };
    case "PROCESSING":
      return {
        label: "Processing",
        classes: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
      };
    case "IGNORED":
      return {
        label: "Ignored",
        classes: "bg-[#f2f4f5] text-[#6e6a68] border border-[#d9d9d9]",
      };
  }
}
