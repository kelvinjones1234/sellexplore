"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CopyIcon,
  EditIcon,
  LandmarkIcon,
  Loader2Icon,
  RefreshCwIcon,
  SearchIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import {
  listNigerianBanksAction,
  resolveVendorBankAccountAction,
  syncVendorSubaccountStatusAction,
  upsertVendorPaystackSubaccountAction,
} from "@/src/actions/vendor-payouts.actions";
import type {
  PaystackBankOption,
  VendorPaystackSubaccountDTO,
} from "@/src/lib/payments/paystack/subaccounts.service";

interface BankSubaccountCardProps {
  subaccount: VendorPaystackSubaccountDTO | null;
  storeName: string;
  isEditing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  onSubaccountChange: (next: VendorPaystackSubaccountDTO) => void;
}

const NUBAN_RE = /^\d{10}$/;

const POPULAR_BANK_KEYWORDS: Array<{ label: string; match: string[] }> = [
  { label: "GTBank", match: ["guaranty trust", "gtbank"] },
  { label: "Access Bank", match: ["access bank"] },
  { label: "Zenith Bank", match: ["zenith"] },
  { label: "UBA", match: ["united bank for africa", "uba"] },
  { label: "First Bank", match: ["first bank of nigeria", "first bank"] },
  { label: "OPay", match: ["opay", "paycom"] },
  { label: "Moniepoint", match: ["moniepoint"] },
  { label: "Kuda", match: ["kuda"] },
  { label: "PalmPay", match: ["palmpay"] },
];

function formatNubanDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (clean.length !== 10) return digits;
  return `${clean.slice(0, 4)} ${clean.slice(4, 7)} ${clean.slice(7, 10)}`;
}

function formatLagosSyncTime(iso: string | null): string {
  if (!iso) return "Not synced yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Not synced yet";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

export default function BankSubaccountCard({
  subaccount,
  storeName,
  isEditing: controlledEditing,
  onEditingChange,
  onSubaccountChange,
}: BankSubaccountCardProps) {
  const { showToast } = useToast();

  const [internalEditing, setInternalEditing] = useState(!subaccount);
  const isEditing =
    controlledEditing !== undefined ? controlledEditing : internalEditing;

  const setEditingState = useCallback(
    (next: boolean) => {
      if (controlledEditing === undefined) {
        setInternalEditing(next);
      }
      onEditingChange?.(next);
    },
    [controlledEditing, onEditingChange],
  );

  const [banks, setBanks] = useState<PaystackBankOption[]>([]);
  const [banksLoading, setBanksLoading] = useState(!subaccount);
  const [banksError, setBanksError] = useState<string | null>(null);
  const [bankQuery, setBankQuery] = useState("");
  const [selectedBank, setSelectedBank] = useState<PaystackBankOption | null>(
    subaccount
      ? {
          code: subaccount.bankCode,
          name: subaccount.bankName,
          slug: subaccount.bankCode.toLowerCase(),
        }
      : null,
  );
  const [bankListOpen, setBankListOpen] = useState(false);

  const [accountNumber, setAccountNumber] = useState(
    subaccount?.accountNumber ?? "",
  );
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [resolvedPreview, setResolvedPreview] = useState<{
    bankCode: string;
    accountNumber: string;
    accountName: string;
    isSandboxFallback?: boolean;
  } | null>(() =>
    subaccount
      ? {
          bankCode: subaccount.bankCode,
          accountNumber: subaccount.accountNumber,
          accountName: subaccount.accountName,
        }
      : null,
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [copiedField, setCopiedField] = useState<"nuban" | "code" | null>(null);

  const resolveSeqRef = useRef(0);
  const lastAttemptedKeyRef = useRef<string | null>(
    subaccount ? `${subaccount.bankCode}:${subaccount.accountNumber}` : null,
  );

  const loadBanks = useCallback(async () => {
    setBanksLoading(true);
    setBanksError(null);
    try {
      const res = await listNigerianBanksAction();
      if (!res.success) {
        setBanksError(res.error);
        return;
      }
      setBanks(res.banks);
    } catch (err) {
      setBanksError(
        err instanceof Error ? err.message : "Could not load Nigerian banks.",
      );
    } finally {
      setBanksLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isEditing || banks.length > 0 || banksError) return;
    let cancelled = false;

    (async () => {
      setBanksLoading(true);
      try {
        const res = await listNigerianBanksAction();
        if (cancelled) return;
        if (!res.success) {
          setBanksError(res.error);
          return;
        }
        setBanks(res.banks);
      } catch (err) {
        if (!cancelled) {
          setBanksError(
            err instanceof Error
              ? err.message
              : "Could not load Nigerian banks.",
          );
        }
      } finally {
        if (!cancelled) {
          setBanksLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isEditing, banks.length, banksError]);

  const runResolve = useCallback(
    async (bankCode: string, nuban: string) => {
      const seq = ++resolveSeqRef.current;
      setResolving(true);
      setResolveError(null);
      setResolvedPreview(null);

      try {
        const res = await resolveVendorBankAccountAction({
          bankCode,
          accountNumber: nuban,
        });
        if (seq !== resolveSeqRef.current) return;
        if (!res.success) {
          setResolveError(res.error);
          return;
        }
        setResolvedPreview({
          bankCode: res.bankCode,
          accountNumber: res.accountNumber,
          accountName: res.accountName,
          isSandboxFallback: res.isSandboxFallback,
        });
      } catch (err) {
        if (seq !== resolveSeqRef.current) return;
        setResolveError(
          err instanceof Error
            ? err.message
            : "Could not verify account number.",
        );
      } finally {
        if (seq === resolveSeqRef.current) {
          setResolving(false);
        }
      }
    },
    [],
  );

  // Automatically resolve 10-digit NUBAN whenever bank + 10 digits are ready
  useEffect(() => {
    if (!isEditing) return;
    if (!selectedBank?.code || !NUBAN_RE.test(accountNumber)) {
      return;
    }

    const pairKey = `${selectedBank.code}:${accountNumber}`;
    if (lastAttemptedKeyRef.current === pairKey) {
      return;
    }

    if (
      resolvedPreview &&
      resolvedPreview.bankCode === selectedBank.code &&
      resolvedPreview.accountNumber === accountNumber
    ) {
      lastAttemptedKeyRef.current = pairKey;
      return;
    }

    const bankCode = selectedBank.code;
    const timer = window.setTimeout(() => {
      lastAttemptedKeyRef.current = pairKey;
      void runResolve(bankCode, accountNumber);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [isEditing, selectedBank, accountNumber, resolvedPreview, runResolve]);

  const popularBanks = useMemo(() => {
    if (banks.length === 0) return [];
    const matched: Array<{ label: string; bank: PaystackBankOption }> = [];
    const usedCodes = new Set<string>();

    for (const preset of POPULAR_BANK_KEYWORDS) {
      const found = banks.find((b) => {
        if (usedCodes.has(b.code)) return false;
        const lower = b.name.toLowerCase();
        return preset.match.some((kw) => lower.includes(kw));
      });
      if (found) {
        usedCodes.add(found.code);
        matched.push({ label: preset.label, bank: found });
      }
    }
    return matched.slice(0, 6);
  }, [banks]);

  const filteredBanks = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    if (!q) return banks.slice(0, 80);
    return banks
      .filter(
        (b) =>
          b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q),
      )
      .slice(0, 80);
  }, [banks, bankQuery]);

  const isResolvedForCurrentInput = Boolean(
    resolvedPreview &&
      selectedBank &&
      resolvedPreview.bankCode === selectedBank.code &&
      resolvedPreview.accountNumber === accountNumber,
  );

  const handleAccountNumberChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, "").slice(0, 10);
    resolveSeqRef.current += 1;
    lastAttemptedKeyRef.current = null;
    setResolving(false);
    setAccountNumber(digitsOnly);
    setResolvedPreview(null);
    setResolveError(null);
    setSaveError(null);
  };

  const handleSelectBank = (bank: PaystackBankOption) => {
    resolveSeqRef.current += 1;
    lastAttemptedKeyRef.current = null;
    setResolving(false);
    setSelectedBank(bank);
    setBankListOpen(false);
    setBankQuery("");
    setResolvedPreview(null);
    setResolveError(null);
    setSaveError(null);
  };

  const handleCopy = async (value: string, field: "nuban" | "code") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1800);
    } catch {
      showToast("Copy failed", "Could not copy to clipboard.", "error");
    }
  };

  const handleSaveSubaccount = async () => {
    if (!selectedBank || !isResolvedForCurrentInput) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await upsertVendorPaystackSubaccountAction({
        bankCode: selectedBank.code,
        bankName: selectedBank.name,
        accountNumber,
      });

      if (!res.success) {
        setSaveError(res.error);
        return;
      }

      onSubaccountChange(res.subaccount);
      setEditingState(false);
      showToast(
        res.mode === "created" ? "Payout bank saved" : "Payout bank updated",
        res.subaccount.isVerified
          ? "Online payments are active and verified."
          : "Bank saved. Payouts settle automatically (T+1) once 1-time verification completes.",
        "success",
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save payout bank.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSyncVerification = async () => {
    setSyncing(true);
    try {
      const res = await syncVendorSubaccountStatusAction();
      if (!res.success) {
        showToast("Sync failed", res.error, "error");
        return;
      }
      onSubaccountChange(res.subaccount);
      showToast(
        "Verification synced",
        res.subaccount.isVerified
          ? "Online payments are active & verified."
          : "Still pending 1-time Paystack settlement verification.",
        res.subaccount.isVerified ? "success" : "info",
      );
    } catch (err) {
      showToast(
        "Sync failed",
        err instanceof Error ? err.message : "Could not check verification.",
        "error",
      );
    } finally {
      setSyncing(false);
    }
  };

  const openEditor = () => {
    resolveSeqRef.current += 1;
    setResolving(false);
    setResolveError(null);
    setSaveError(null);
    setBankListOpen(false);
    setBankQuery("");
    if (banks.length === 0) {
      setBanksLoading(true);
      setBanksError(null);
    }

    if (subaccount) {
      setSelectedBank({
        code: subaccount.bankCode,
        name: subaccount.bankName,
        slug: subaccount.bankCode.toLowerCase(),
      });
      setAccountNumber(subaccount.accountNumber);
      setResolvedPreview({
        bankCode: subaccount.bankCode,
        accountNumber: subaccount.accountNumber,
        accountName: subaccount.accountName,
      });
      lastAttemptedKeyRef.current = `${subaccount.bankCode}:${subaccount.accountNumber}`;
    } else {
      setSelectedBank(null);
      setAccountNumber("");
      setResolvedPreview(null);
      lastAttemptedKeyRef.current = null;
    }
    setEditingState(true);
  };

  /* ───────────────────────────────────────────────────────────────────────────
     MODE A: Connected Settlement Bank Destination Card
     ─────────────────────────────────────────────────────────────────────────── */
  if (subaccount && !isEditing) {
    const isVerified = subaccount.isActive && subaccount.isVerified;

    return (
      <section
        aria-label="Settlement bank destination"
        className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 flex flex-col justify-between gap-4 h-full min-w-0"
      >
        <div className="space-y-3.5 min-w-0">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-10 h-10 rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] flex items-center justify-center shrink-0">
                <LandmarkIcon
                  className="w-5 h-5 text-[#0f0e0d]"
                  strokeWidth={1.75}
                />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#0f0e0d] truncate">
                  Settlement Bank
                </h2>
                <p className="text-[11.5px] text-[#6e6a68] truncate">
                  T+1 Paystack Auto-Split · {storeName}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
                isVerified
                  ? "bg-[#d9ece2] text-[#0f4d32] border border-[#b5d6c5]"
                  : "bg-[#f5e7c8] text-[#6b4208] border border-[#e3ca93]"
              }`}
            >
              {isVerified ? (
                <CheckCircle2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <ClockIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              <span>{isVerified ? "Verified" : "Pending Verify"}</span>
            </span>
          </div>

          {/* Tactile Bank Plate */}
          <div className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3.5 sm:p-4 space-y-3 min-w-0">
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#6e6a68]">
                  Account Holder
                </p>
                <p className="mt-0.5 text-[14.5px] font-semibold tracking-[-0.015em] text-[#0f0e0d] truncate">
                  {subaccount.accountName}
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffffff] border border-[#ebebeb] text-[11px] font-medium text-[#332f2d] shrink-0 max-w-[140px] truncate">
                {subaccount.bankName}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#ebebeb] min-w-0">
              <div className="min-w-0">
                <p className="text-[11px] text-[#6e6a68]">NUBAN Account</p>
                <p className="font-mono text-[16px] font-semibold tracking-[0.06em] text-[#0f0e0d] tabular-nums truncate">
                  {formatNubanDisplay(subaccount.accountNumber)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy(subaccount.accountNumber, "nuban")}
                aria-label="Copy NUBAN account number"
                className="min-h-[36px] px-3 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[11.5px] font-medium text-[#332f2d] inline-flex items-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
              >
                {copiedField === "nuban" ? (
                  <CheckIcon className="w-3.5 h-3.5 text-[#116341]" strokeWidth={2} />
                ) : (
                  <CopyIcon className="w-3.5 h-3.5 text-[#6e6a68]" strokeWidth={1.75} />
                )}
                <span>{copiedField === "nuban" ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#ebebeb] text-[11px] text-[#6e6a68] tabular-nums min-w-0">
              <button
                type="button"
                onClick={() => void handleCopy(subaccount.subaccountCode, "code")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#ebebeb] font-mono text-[11px] text-[#332f2d] hover:text-[#BC5633] truncate transition-colors duration-150 cursor-pointer"
                title="Copy Paystack subaccount code"
              >
                <span className="truncate">{subaccount.subaccountCode}</span>
                {copiedField === "code" ? (
                  <CheckIcon className="w-3 h-3 text-[#116341] shrink-0" />
                ) : (
                  <CopyIcon className="w-3 h-3 shrink-0" />
                )}
              </button>
              <span className="shrink-0">
                Synced {formatLagosSyncTime(subaccount.lastSyncedAt)}
              </span>
            </div>
          </div>

          {!isVerified && (
            <div className="rounded-[12px] bg-[#f7ebd1] border border-[#e3ca93] px-3.5 py-2.5 text-[12px] leading-[1.45] text-[#6b4208]">
              Online checkout is live now. Next-day (T+1) payouts start
              automatically once Paystack completes 1-time verification.
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleSyncVerification}
            disabled={syncing}
            className={`flex-1 min-h-[44px] px-4 rounded-full text-[13px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] ${
              isVerified
                ? "bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d]"
                : "bg-[#BC5633] hover:bg-[#A34828] text-[#ffffff]"
            }`}
          >
            {syncing ? (
              <Loader2Icon
                className="w-4 h-4 animate-spin shrink-0"
                strokeWidth={1.75}
              />
            ) : (
              <RefreshCwIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            <span>
              {syncing
                ? "Checking..."
                : isVerified
                  ? "Sync Status"
                  : "Check Verification"}
            </span>
          </button>

          <button
            type="button"
            onClick={openEditor}
            disabled={syncing}
            className="min-h-[44px] px-4 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
          >
            <EditIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span>Change Bank</span>
          </button>
        </div>
      </section>
    );
  }

  /* ───────────────────────────────────────────────────────────────────────────
     MODE B: Guided 3-Step Bank Setup / Update Flow
     ─────────────────────────────────────────────────────────────────────────── */
  const step1Done = Boolean(selectedBank);
  const step2Done = isResolvedForCurrentInput;

  return (
    <section
      aria-label="Connect Nigerian payout bank"
      className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4 min-w-0"
    >
      {/* Setup Header + Stepper */}
      <div className="space-y-3 min-w-0">
        <div className="flex items-start justify-between gap-2.5 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] flex items-center justify-center shrink-0 mt-0.5">
              <LandmarkIcon
                className="w-5 h-5 text-[#0f0e0d]"
                strokeWidth={1.75}
              />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] sm:text-[16px] font-semibold tracking-[-0.02em] text-[#0f0e0d]">
                {subaccount
                  ? "Update Settlement Bank"
                  : "Connect Your Nigerian Payout Bank"}
              </h2>
              <p className="text-[12px] sm:text-[13px] text-[#6e6a68] mt-0.5">
                Accept cards &amp; bank transfers on {storeName} with automatic
                T+1 payouts.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#e5e8eb] text-[#1f1d1b] border border-[#d0d5da] shrink-0">
            {subaccount ? "Editing" : "Setup Required"}
          </span>
        </div>

        {/* 3-Step Line-Connected Stepper */}
        <ol
          aria-label="Bank setup steps"
          className="flex items-center pt-1.5 min-w-0"
        >
          {[
            { num: 1, label: "Bank", done: step1Done, active: !step1Done },
            {
              num: 2,
              label: "NUBAN",
              done: step2Done,
              active: step1Done && !step2Done,
            },
            {
              num: 3,
              label: "Confirm",
              done: false,
              active: step1Done && step2Done,
            },
          ].map((step, index, arr) => (
            <React.Fragment key={step.num}>
              <li
                aria-current={step.active ? "step" : undefined}
                className="flex items-center gap-1.5 shrink-0"
              >
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-medium inline-flex items-center justify-center shrink-0 tabular-nums ${
                    step.done
                      ? "bg-[#116341] text-[#ffffff]"
                      : step.active
                        ? "bg-[#BC5633] text-[#ffffff]"
                        : "bg-[#eceff1] text-[#6e6a68]"
                  }`}
                >
                  {step.done ? (
                    <CheckIcon className="w-3 h-3" />
                  ) : (
                    step.num
                  )}
                </span>
                <span
                  className={`text-[12px] font-medium whitespace-nowrap ${
                    step.done
                      ? "text-[#116341]"
                      : step.active
                        ? "text-[#0f0e0d]"
                        : "text-[#6e6a68]"
                  }`}
                >
                  {step.label}
                </span>
              </li>

              {index < arr.length - 1 && (
                <li
                  aria-hidden="true"
                  className={`flex-1 h-[1.5px] mx-2 sm:mx-3 rounded-full ${
                    step.done ? "bg-[#116341]" : "bg-[#e2e5e8]"
                  }`}
                />
              )}
            </React.Fragment>
          ))}
        </ol>
      </div>

      {/* Step 1: Popular Quick-Pick + Searchable Bank Selector */}
      <div className="space-y-2.5 pt-2 border-t border-[#ebebeb] min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-medium text-[#0f0e0d]">
            1. Select Nigerian Bank
          </span>
          {selectedBank && (
            <button
              type="button"
              onClick={() => setBankListOpen((prev) => !prev)}
              className="min-h-[30px] px-3 py-1 rounded-full bg-[#f4dfd6] hover:bg-[#ebd0c4] border border-[#dfb7a6] text-[12px] font-medium text-[#8f3d21] transition-colors duration-150 cursor-pointer"
            >
              {bankListOpen ? "Hide list" : "Browse all"}
            </button>
          )}
        </div>

        {/* Selected Bank Pill Card */}
        {selectedBank && !bankListOpen ? (
          <button
            type="button"
            onClick={() => setBankListOpen(true)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] bg-[#f8f9fa] hover:bg-[#f2f4f5] border border-[#d9d9d9] flex items-center justify-between gap-2 text-left active:scale-[0.99] transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2Icon
                className="w-4 h-4 text-[#116341] shrink-0"
                strokeWidth={1.75}
              />
              <span className="text-[13.5px] font-medium text-[#0f0e0d] truncate">
                {selectedBank.name}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11.5px] text-[#6e6a68] tabular-nums shrink-0">
              <span>{selectedBank.code}</span>
              <ChevronDownIcon className="w-3.5 h-3.5" />
            </span>
          </button>
        ) : (
          <div className="space-y-2.5">
            {/* Quick-pick Nigerian bank chips */}
            {popularBanks.length > 0 && !bankQuery.trim() && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {popularBanks.map(({ label, bank }) => {
                  const isActive = selectedBank?.code === bank.code;
                  return (
                    <button
                      key={bank.code}
                      type="button"
                      onClick={() => handleSelectBank(bank)}
                      className={`min-h-[36px] px-3 rounded-full text-[12px] font-medium border active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer ${
                        isActive
                          ? "bg-[#0f0e0d] border-[#0f0e0d] text-[#ffffff]"
                          : "bg-[#f8f9fa] hover:bg-[#f2f4f5] border-[#ebebeb] text-[#332f2d]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search Input */}
            <div className="relative">
              <SearchIcon
                className="w-4 h-4 text-[#6e6a68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={bankQuery}
                onFocus={() => setBankListOpen(true)}
                onChange={(e) => {
                  setBankQuery(e.target.value);
                  setBankListOpen(true);
                }}
                placeholder="Search any Nigerian bank (e.g. GTBank, OPay, Fidelity)..."
                aria-label="Search Nigerian banks"
                className="w-full h-11 min-h-[44px] pl-10 pr-3.5 rounded-[12px] bg-[#ffffff] border border-[#d9d9d9] text-[16px] sm:text-[13.5px] text-[#0f0e0d] placeholder:text-[#787574] focus:outline-none focus:border-[#BC5633]"
              />
            </div>

            {banksLoading ? (
              <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] p-3.5 flex items-center gap-2 text-[12px] text-[#6e6a68]">
                <Loader2Icon
                  className="w-4 h-4 animate-spin text-[#BC5633] shrink-0"
                  strokeWidth={1.75}
                />
                <span>Loading Nigerian banks from Paystack...</span>
              </div>
            ) : banksError ? (
              <div className="rounded-[12px] bg-[#f9e1e1] border border-[#e8b4b0] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-[12px] text-[#8a1f17]">{banksError}</p>
                <button
                  type="button"
                  onClick={loadBanks}
                  className="min-h-[40px] px-4 rounded-full bg-[#ffffff] hover:bg-[#f8f9fa] border border-[#e8b4b0] text-[12px] font-medium text-[#8a1f17] shrink-0 cursor-pointer"
                >
                  Retry Banks
                </button>
              </div>
            ) : bankListOpen || bankQuery.trim().length > 0 ? (
              <div
                role="listbox"
                aria-label="Nigerian banks"
                className="max-h-52 overflow-y-auto rounded-[12px] bg-[#ffffff] border border-[#d9d9d9] divide-y divide-[#ebebeb]"
              >
                {filteredBanks.length === 0 ? (
                  <p className="p-3.5 text-[12px] text-[#6e6a68]">
                    No Nigerian bank matched &ldquo;{bankQuery}&rdquo;.
                  </p>
                ) : (
                  filteredBanks.map((bank) => {
                    const active = selectedBank?.code === bank.code;
                    return (
                      <button
                        key={bank.code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => handleSelectBank(bank)}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-[13.5px] transition-colors duration-150 cursor-pointer ${
                          active
                            ? "bg-[#f2f4f5] font-medium text-[#0f0e0d]"
                            : "bg-[#ffffff] text-[#332f2d] hover:bg-[#f8f9fa]"
                        }`}
                      >
                        <span className="truncate min-w-0">{bank.name}</span>
                        <span className="text-[11.5px] text-[#6e6a68] tabular-nums shrink-0">
                          {bank.code}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setBankListOpen(true)}
                className="min-h-[36px] px-3.5 rounded-full bg-[#f4dfd6] hover:bg-[#ebd0c4] border border-[#dfb7a6] text-[12px] font-medium text-[#8f3d21] inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
              >
                <span>Browse all {banks.length} Nigerian banks</span>
                <ChevronDownIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Step 2: 10-Digit NUBAN Input + Automatic Verification */}
      <div className="space-y-2 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="vendor-nuban-input"
            className="text-[12.5px] font-medium text-[#0f0e0d]"
          >
            2. 10-Digit NUBAN Account Number
          </label>
          <span className="text-[11.5px] text-[#6e6a68] tabular-nums">
            {accountNumber.length}/10 digits
          </span>
        </div>

        <input
          id="vendor-nuban-input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          value={accountNumber}
          onChange={(e) => handleAccountNumberChange(e.target.value)}
          placeholder="0123456789"
          className="w-full h-11 min-h-[44px] px-3.5 rounded-[12px] bg-[#ffffff] border border-[#d9d9d9] font-mono text-[16px] sm:text-[14px] text-[#0f0e0d] tabular-nums tracking-[0.08em] placeholder:text-[#787574] focus:outline-none focus:border-[#BC5633]"
        />

        {resolving && (
          <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] px-3.5 py-2.5 flex items-center gap-2 text-[12px] text-[#332f2d]">
            <Loader2Icon
              className="w-4 h-4 animate-spin text-[#BC5633] shrink-0"
              strokeWidth={1.75}
            />
            <span>Resolving account holder name with Paystack...</span>
          </div>
        )}

        {isResolvedForCurrentInput && resolvedPreview && (
          resolvedPreview.isSandboxFallback ? (
            <div className="rounded-[12px] bg-[#f7ebd1] border border-[#e3ca93] px-3.5 py-3 flex items-start gap-2.5 min-w-0">
              <ClockIcon
                className="w-4 h-4 text-[#6b4208] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#6b4208]">
                  Paystack Test Mode — Daily Resolve Limit Reached
                </p>
                <p className="text-[13.5px] font-semibold text-[#0f0e0d] mt-0.5 break-words">
                  {resolvedPreview.accountName}
                </p>
                <p className="text-[11.5px] text-[#6b4208] mt-1 leading-[1.4]">
                  Paystack test keys allow 3 live NUBAN lookups per day. Live
                  keys verify the real account holder name automatically.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-[12px] bg-[#dff0e7] border border-[#b5d6c5] px-3.5 py-3 flex items-start gap-2.5 min-w-0">
              <CheckCircle2Icon
                className="w-4 h-4 text-[#0f4d32] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#0f4d32]">
                  Verified Account Holder
                </p>
                <p className="text-[14px] font-semibold text-[#0f0e0d] mt-0.5 break-words">
                  {resolvedPreview.accountName}
                </p>
              </div>
            </div>
          )
        )}

        {resolveError && (
          <div className="rounded-[12px] bg-[#f9e1e1] border border-[#e8b4b0] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircleIcon
                className="w-4 h-4 text-[#8a1f17] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <p className="text-[12px] text-[#8a1f17] min-w-0">
                {resolveError}
              </p>
            </div>
            {selectedBank && NUBAN_RE.test(accountNumber) && (
              <button
                type="button"
                onClick={() => runResolve(selectedBank.code, accountNumber)}
                className="min-h-[36px] px-3.5 rounded-full bg-[#ffffff] hover:bg-[#f8f9fa] border border-[#e8b4b0] text-[12px] font-medium text-[#8a1f17] shrink-0 cursor-pointer"
              >
                Retry Verify
              </button>
            )}
          </div>
        )}
      </div>

      {saveError && (
        <div
          role="alert"
          className="rounded-[12px] bg-[#f9e1e1] border border-[#e8b4b0] px-3.5 py-2.5 text-[12px] text-[#8a1f17]"
        >
          {saveError}
        </div>
      )}

      {/* Step 3: Confirm & Save */}
      <div className="space-y-2.5 pt-2 border-t border-[#ebebeb]">
        <p className="text-[12px] text-[#6e6a68]">
          3. Confirm &amp; Save — Online payments split directly to this bank
          and settle on the next working day (T+1).
        </p>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
          {subaccount && (
            <button
              type="button"
              onClick={() => setEditingState(false)}
              disabled={saving}
              className="min-h-[44px] px-5 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[13px] font-medium active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveSubaccount}
            disabled={saving || !isResolvedForCurrentInput}
            className="flex-1 sm:flex-initial min-h-[44px] px-6 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-[#ffffff] text-[13px] font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
          >
            {saving && (
              <Loader2Icon
                className="w-4 h-4 animate-spin shrink-0"
                strokeWidth={1.75}
              />
            )}
            <span>
              {saving
                ? "Saving Payout Bank..."
                : subaccount
                  ? "Confirm & Update Bank Account"
                  : "Confirm & Save Payout Bank"}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
