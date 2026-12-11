export type AdminPayoutStatus =
  | "active"
  | "pending"
  | "restricted"
  | "not_started";

export interface PayoutSubaccountFlags {
  isActive: boolean;
  isVerified: boolean;
}

/** Select fragment for the Paystack subaccount fields admin views need. */
export const adminPayoutSubaccountSelect = {
  select: { subaccountCode: true, isActive: true, isVerified: true },
} as const;

/** Maps a Paystack subaccount row to the admin payout status vocabulary. */
export function derivePayoutStatus(
  sub: PayoutSubaccountFlags | null | undefined,
): AdminPayoutStatus {
  if (!sub) return "not_started";
  if (!sub.isActive) return "restricted";
  return sub.isVerified ? "active" : "pending";
}
