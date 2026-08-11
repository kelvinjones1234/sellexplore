"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  CopyIcon,
  CreditCardIcon,
  DownloadIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  LandmarkIcon,
  ListChecksIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  SettingsIcon,
} from "@/src/components/icons";
import WalletSetupFlow from "./WalletSetupFlow";
import ChangePinModal from "./ChangePinModal";
import ContactSupportModal from "./ContactSupportModal";
import UpdateWalletDetailsModal from "./UpdateWalletDetailsModal";
import WithdrawModal from "./WithdrawalModal";
import type {
  WalletStatusResult,
  WalletTransaction,
} from "@/src/actions/wallet.actions";
import {
  getWalletStatusAction,
  getTransactionsAction,
} from "@/src/actions/wallet.actions";

export type Transaction = WalletTransaction;

interface QuickAction {
  id: string;
  title: string;
  icon: React.ReactNode;
  description: string;
  color: string;
}

type WalletStatus = WalletStatusResult;

const Main = () => {
  const router = useRouter();
  const [expandedSections, setExpandedSections] = useState<string[]>([
    "balance-overview",
    "recent-transactions",
  ]);
  const [showBalance, setShowBalance] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [walletStatus, setWalletStatus] = useState<WalletStatus>({
    activated: false,
    disabled: false,
    bank_name: null,
    bank_code: null,
    account_number: null,
    account_name: null,
    balance: 0,
    currency: "NGN",
  });
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isWalletSetupOpen, setIsWalletSetupOpen] = useState(false);
  const [isChangePinOpen, setIsChangePinOpen] = useState(false);
  const [isContactSupportOpen, setIsContactSupportOpen] = useState(false);
  const [isUpdateDetailsOpen, setIsUpdateDetailsOpen] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const banks = [
    { value: "058", label: "GTBank" },
    { value: "011", label: "First Bank" },
    { value: "044", label: "Access Bank" },
    { value: "063", label: "Diamond Bank" },
    { value: "050", label: "Ecobank Nigeria" },
    { value: "070", label: "Fidelity Bank" },
    { value: "214", label: "FCMB" },
    { value: "301", label: "Jaiz Bank" },
    { value: "082", label: "Keystone Bank" },
    { value: "039", label: "Stanbic IBTC Bank" },
    { value: "232", label: "Sterling Bank" },
    { value: "032", label: "Union Bank" },
    { value: "033", label: "UBA" },
    { value: "215", label: "Unity Bank" },
    { value: "035", label: "Wema Bank" },
    { value: "057", label: "Zenith Bank" },
    { value: "101", label: "Providus Bank" },
    { value: "104", label: "Parallex Bank" },
    { value: "107", label: "Optimus Bank" },
    { value: "105", label: "Premium Trust Bank" },
    { value: "106", label: "Signature Bank" },
    { value: "100", label: "SunTrust Bank" },
    { value: "102", label: "Titan Trust Bank" },
    { value: "103", label: "Globus Bank" },
    { value: "076", label: "Polaris Bank" },
    { value: "068", label: "Standard Chartered Bank" },
    { value: "999992", label: "Opay" },
  ];

  const quickActions: QuickAction[] = [
    {
      id: "withdraw",
      title: "Withdraw",
      icon: <ArrowUpRightIcon className="w-5 h-5" />,
      description: "Withdraw to your bank",
      color: "var(--color-brand-primary)",
    },
    {
      id: "transactions",
      title: "Transactions",
      icon: <ListChecksIcon className="w-5 h-5" />,
      description: "View full history",
      color: "var(--color-accent)",
    },
    {
      id: "change-pin",
      title: "Change PIN",
      icon: <SettingsIcon className="w-5 h-5" />,
      description: "Update your wallet PIN",
      color: "var(--color-info)",
    },
    {
      id: "update-details",
      title: "Bank Details",
      icon: <CreditCardIcon className="w-5 h-5" />,
      description: "Update settlement bank",
      color: "var(--color-success)",
    },
  ];

  const fetchWalletStatus = useCallback(async () => {
    try {
      const res = await getWalletStatusAction();
      if (!res.success) {
        console.error("Failed to fetch wallet status:", res.error);
        return;
      }
      setWalletStatus(res.wallet);
      if (!res.wallet.activated) {
        setIsWalletSetupOpen(true);
      }
    } catch (err) {
      console.error("Failed to fetch wallet status:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await getTransactionsAction({});
      if (!res.success) {
        console.error("Failed to fetch transactions:", res.error);
        return;
      }
      setTransactions(res.transactions);
    } catch (err) {
      console.error("Failed to fetch transactions:", err);
    }
  }, []);

  useEffect(() => {
    fetchWalletStatus();
  }, [fetchWalletStatus]);

  useEffect(() => {
    if (!walletStatus.activated) return;
    fetchTransactions();
  }, [walletStatus.activated, fetchTransactions]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId],
    );
  };

  const formatAmount = (amount: number) => {
    return `₦${amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      return "Just now";
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  };

  const getTransactionIcon = (type: string, status: string) => {
    if (status === "pending")
      return <ClockIcon className="w-4 h-4 text-[var(--color-warning)]" />;
    if (status === "failed")
      return (
        <ExternalLinkIcon className="w-4 h-4 text-[var(--color-danger)]" />
      );

    switch (type) {
      case "received":
        return (
          <ArrowDownLeftIcon className="w-4 h-4 text-[var(--color-success)]" />
        );
      case "withdrawal":
        return (
          <CreditCardIcon className="w-4 h-4 text-[var(--color-accent)]" />
        );
      case "deposit":
        return (
          <PlusIcon className="w-4 h-4 text-[var(--color-brand-primary)]" />
        );
      default:
        return <MoreHorizontalIcon className="w-4 h-4" />;
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const exportStatements = () => {
    if (transactions.length === 0) return;
    const header = ["Date", "Type", "Description", "Reference", "Status", "Amount"];
    const rows = transactions.map((t) => [
      new Date(t.timestamp).toISOString(),
      t.type,
      t.description,
      t.paystack_reference ?? "",
      t.status,
      (t.type === "withdrawal" ? -1 : 1) * t.amount,
    ]);
    const csv = [header, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wallet-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRequestPinReset = () => {
    setIsContactSupportOpen(true);
  };

  const handleChangePinClose = () => {
    setIsChangePinOpen(false);
    fetchWalletStatus();
  };

  const handleWalletSetupSuccess = () => {
    fetchWalletStatus();
    setIsWalletSetupOpen(false);
  };

  const handleWithdrawSuccess = () => {
    fetchWalletStatus();
    fetchTransactions();
    setIsWithdrawOpen(false);
  };

  const handleQuickAction = (actionId: string) => {
    if (actionId === "transactions") {
      router.push("/dashboard/payment/wallet/transactions");
      return;
    }
    if (!walletStatus.activated) {
      setIsWalletSetupOpen(true);
      return;
    }
    if (actionId === "withdraw") {
      setIsWithdrawOpen(true);
    } else if (actionId === "change-pin") {
      setIsChangePinOpen(true);
    } else if (actionId === "update-details") {
      setIsUpdateDetailsOpen(true);
    }
  };

  const filteredTransactions = useMemo(
    () =>
      transactions.filter(
        (transaction) =>
          selectedFilter === "all" || transaction.type === selectedFilter,
      ),
    [transactions, selectedFilter],
  );

  const typeCounts = useMemo(
    () => ({
      all: transactions.length,
      received: transactions.filter((t) => t.type === "received").length,
      withdrawal: transactions.filter((t) => t.type === "withdrawal").length,
    }),
    [transactions],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-primary)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2Icon className="w-8 h-8 animate-spin text-[var(--color-brand-primary)]" />
          <span className="text-[var(--color-text-secondary)] font-medium">
            Loading wallet...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)]">
      {/* Modals */}
      <WalletSetupFlow
        isOpen={isWalletSetupOpen}
        onClose={() => setIsWalletSetupOpen(false)}
        onSuccess={handleWalletSetupSuccess}
        banks={banks}
      />
      <ChangePinModal isOpen={isChangePinOpen} onClose={handleChangePinClose} />
      <ContactSupportModal
        isOpen={isContactSupportOpen}
        onClose={() => setIsContactSupportOpen(false)}
      />
      <UpdateWalletDetailsModal
        isOpen={isUpdateDetailsOpen}
        onClose={() => setIsUpdateDetailsOpen(false)}
        banks={banks}
        initialBankCode={walletStatus.bank_code || "058"}
        initialAccountNumber={walletStatus.account_number || ""}
      />
      <WithdrawModal
        isOpen={isWithdrawOpen}
        onClose={() => setIsWithdrawOpen(false)}
        balance={walletStatus.balance || 0}
        onSuccess={handleWithdrawSuccess}
      />

      {/* Breadcrumb */}
      <div className="sticky top-0 z-50">
        <header className="bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
              <Link
                href="/dashboard"
                className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
              >
                Dashboard
              </Link>
              <span>›</span>
              <Link
                href="/dashboard/payment"
                className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
              >
                Payment
              </Link>
              <span>›</span>
              <span>Wallet</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchWalletStatus}
                aria-label="Refresh wallet"
                className="p-2 hover:bg-[var(--color-bg-secondary)] rounded-lg transition-colors"
              >
                <RefreshCwIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
              </button>
              <button
                onClick={() => setIsChangePinOpen(true)}
                aria-label="Change PIN"
                className="p-2 hover:bg-[var(--color-bg-secondary)] rounded-lg transition-colors"
              >
                <SettingsIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
              </button>
            </div>
          </div>
        </header>
      </div>

      <div className="px-2 pt-12 pb-24 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Main Wallet */}
          <div className="lg:col-span-2 space-y-6">
            {/* Balance Overview Section */}
            <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xs border border-[var(--color-border-default)] overflow-hidden">
              <button
                onClick={() => toggleSection("balance-overview")}
                className="w-full flex items-center justify-between p-4 lg:p-6 hover:bg-[var(--color-bg-secondary)] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--color-success)/10] text-[var(--color-success)]">
                    <BanknoteIcon className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
                    Wallet Balance
                  </h2>
                </div>
                <ChevronDownIcon
                  className={`w-5 h-5 text-[var(--color-text-secondary)] transition-transform ${
                    expandedSections.includes("balance-overview")
                      ? "rotate-180"
                      : ""
                  }`}
                />
              </button>

              {expandedSections.includes("balance-overview") && (
                <div className="border-t border-[var(--color-border-default)] p-4 lg:p-6">
                  {/* Main Balance Display */}
                  <div className="flex flex-col items-center justify-center text-center mb-6 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[var(--color-text-secondary)]">
                        Available Balance
                      </span>
                      <button
                        onClick={() => setShowBalance(!showBalance)}
                        aria-label={
                          showBalance ? "Hide balance" : "Show balance"
                        }
                        className="p-1 hover:bg-[var(--color-bg-secondary)] rounded transition-colors"
                      >
                        {showBalance ? (
                          <EyeIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
                        ) : (
                          <EyeOffIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
                        )}
                      </button>
                    </div>

                    <h3 className="text-3xl lg:text-4xl font-bold text-[var(--color-text-primary)] tabular-nums tracking-tight">
                      {showBalance
                        ? formatAmount(walletStatus.balance)
                        : "••••••"}
                    </h3>

                    {walletStatus.activated && walletStatus.account_number ? (
                      <>
                        <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                          <span className="tabular-nums">
                            {walletStatus.account_number}
                          </span>
                          <button
                            onClick={() =>
                              copyToClipboard(
                                walletStatus.account_number || "",
                              )
                            }
                            aria-label="Copy account number"
                            className="p-1 hover:bg-[var(--color-bg-secondary)] rounded transition-colors"
                          >
                            <CopyIcon className="w-3 h-3" />
                          </button>
                        </div>
                        {walletStatus.bank_name && (
                          <p className="text-xs text-[var(--color-text-muted)]">
                            {walletStatus.bank_name}
                          </p>
                        )}
                        <button
                          onClick={() => setIsUpdateDetailsOpen(true)}
                          className="text-sm text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
                        >
                          Update Details
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setIsWalletSetupOpen(true)}
                        className="text-sm font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
                      >
                        Set up your wallet
                      </button>
                    )}
                  </div>

                  {/* Quick Actions Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {quickActions.map((action) => (
                      <button
                        key={action.id}
                        className="flex flex-col items-center gap-2 p-4 rounded-xl border border-[var(--color-border-default)] hover:bg-[var(--color-bg-secondary)] hover:border-[var(--color-brand-primary)]/40 transition-colors"
                        onClick={() => handleQuickAction(action.id)}
                      >
                        <div
                          className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--color-on-brand)]"
                          style={{ backgroundColor: action.color }}
                        >
                          {action.icon}
                        </div>
                        <span className="text-sm font-medium text-[var(--color-text-primary)]">
                          {action.title}
                        </span>
                        <span className="text-xs text-[var(--color-text-secondary)] text-center">
                          {action.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Recent Transactions Section */}
            <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xs border border-[var(--color-border-default)] overflow-hidden">
              <button
                onClick={() => toggleSection("recent-transactions")}
                className="w-full flex items-center justify-between p-4 lg:p-6 hover:bg-[var(--color-bg-secondary)] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--color-accent)/10] text-[var(--color-accent)]">
                    <ListChecksIcon className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
                    Recent Transactions
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push("/dashboard/payment/wallet/transactions");
                    }}
                    className="flex items-center gap-0.5 text-sm text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
                  >
                    View All
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                  <ChevronDownIcon
                    className={`w-5 h-5 text-[var(--color-text-secondary)] transition-transform ${
                      expandedSections.includes("recent-transactions")
                        ? "rotate-180"
                        : ""
                    }`}
                  />
                </div>
              </button>

              {expandedSections.includes("recent-transactions") && (
                <div className="border-t border-[var(--color-border-default)]">
                  {/* Filter Tabs */}
                  <div className="flex items-center gap-2 p-4 border-b border-[var(--color-border-default)] overflow-x-auto">
                    {["all", "received", "withdrawal"].map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setSelectedFilter(filter)}
                        className={`px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border transition-colors ${
                          selectedFilter === filter
                            ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] border-[var(--color-brand-primary)]"
                            : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:border-[var(--color-brand-primary)]/50"
                        }`}
                      >
                        {filter === "all" ? "All" : filter.charAt(0).toUpperCase() + filter.slice(1)}
                        <span
                          className={`ml-1.5 tabular-nums ${
                            selectedFilter === filter ? "opacity-90" : "opacity-60"
                          }`}
                        >
                          {typeCounts[filter as keyof typeof typeCounts]}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Transactions List */}
                  <div className="divide-y divide-[var(--color-border-default)]">
                    {filteredTransactions.length === 0 ? (
                      <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                        <div className="w-10 h-10 rounded-full bg-[var(--color-bg-secondary)] flex items-center justify-center">
                          <ListChecksIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
                        </div>
                        <p className="text-sm text-[var(--color-text-secondary)]">
                          No transactions found
                        </p>
                      </div>
                    ) : (
                      filteredTransactions.map((transaction) => (
                        <div
                          key={transaction.id}
                          className="flex items-center gap-4 p-4 hover:bg-[var(--color-bg-secondary)]/60 transition-colors"
                        >
                          <div className="flex-shrink-0">
                            <div className="w-10 h-10 bg-[var(--color-bg-secondary)] rounded-full flex items-center justify-center">
                              {getTransactionIcon(
                                transaction.type,
                                transaction.status,
                              )}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-[var(--color-text-primary)] text-sm truncate">
                              {transaction.description}
                            </h3>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs text-[var(--color-text-secondary)]">
                                {formatTime(transaction.timestamp)}
                              </span>
                              {transaction.recipient && (
                                <>
                                  <span className="text-xs text-[var(--color-text-muted)]">
                                    •
                                  </span>
                                  <span className="text-xs text-[var(--color-text-secondary)] truncate">
                                    {transaction.recipient}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={`font-semibold text-sm tabular-nums ${
                                transaction.type === "withdrawal"
                                  ? "text-[var(--color-danger)]"
                                  : "text-[var(--color-success)]"
                              }`}
                            >
                              {transaction.type === "withdrawal" ? "-" : "+"}
                              {formatAmount(transaction.amount)}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                                transaction.status === "completed"
                                  ? "bg-[var(--color-success)/10] text-[var(--color-success)]"
                                  : transaction.status === "pending"
                                    ? "bg-[var(--color-warning)/10] text-[var(--color-warning)]"
                                    : "bg-[var(--color-danger)/10] text-[var(--color-danger)]"
                              }`}
                            >
                              {transaction.status === "completed" && (
                                <CheckCircle2Icon className="w-3 h-3" />
                              )}
                              {transaction.status}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Settlement Account & Tools */}
          <div className="space-y-6">
            {/* Settlement Account */}
            <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xs border border-[var(--color-border-default)] p-4 lg:p-6">
              <div className="flex items-center gap-2 mb-4">
                <LandmarkIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
                <h3 className="font-semibold text-[var(--color-text-primary)]">
                  Settlement Account
                </h3>
              </div>

              {walletStatus.activated && walletStatus.bank_name ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-medium text-[var(--color-text-muted)] uppercase tracking-wider">
                      Bank
                    </p>
                    <p className="text-sm font-medium text-[var(--color-text-primary)] mt-1">
                      {walletStatus.bank_name}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[var(--color-text-muted)] uppercase tracking-wider">
                        Account Number
                      </p>
                      <p className="text-sm font-medium text-[var(--color-text-primary)] mt-1 tabular-nums">
                        {walletStatus.account_number ?? "—"}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        copyToClipboard(walletStatus.account_number ?? "")
                      }
                      aria-label="Copy account number"
                      className="p-1.5 hover:bg-[var(--color-bg-secondary)] rounded-lg transition-colors"
                    >
                      <CopyIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
                    </button>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[var(--color-text-muted)] uppercase tracking-wider">
                      Account Name
                    </p>
                    <p className="text-sm font-medium text-[var(--color-text-primary)] mt-1">
                      {walletStatus.account_name ?? "—"}
                    </p>
                  </div>
                  <button
                    onClick={() => setIsUpdateDetailsOpen(true)}
                    className="text-sm font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
                  >
                    Update Details
                  </button>
                </div>
              ) : (
                <div className="py-4 flex flex-col items-center gap-3 text-center">
                  <div className="w-10 h-10 rounded-full bg-[var(--color-bg-secondary)] flex items-center justify-center">
                    <LandmarkIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
                  </div>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    No settlement account set up yet.
                  </p>
                  <button
                    onClick={() => setIsWalletSetupOpen(true)}
                    className="text-sm font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
                  >
                    Set up wallet
                  </button>
                </div>
              )}
            </div>

            {/* Wallet Tools */}
            <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xs border border-[var(--color-border-default)] p-4 lg:p-6">
              <h3 className="font-semibold text-[var(--color-text-primary)] mb-2">
                Wallet Tools
              </h3>

              <div className="space-y-3">
                <button
                  onClick={exportStatements}
                  disabled={transactions.length === 0}
                  className="w-full flex items-center justify-between py-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] transition-colors group disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-[var(--color-text-secondary)]"
                >
                  <div className="flex items-center gap-3">
                    <DownloadIcon className="w-4 h-4" />
                    <span>Export Statements</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>

                <button
                  onClick={() =>
                    router.push("/dashboard/payment/wallet/transactions")
                  }
                  className="w-full flex items-center justify-between py-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <ListChecksIcon className="w-4 h-4" />
                    <span>View Transactions</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>

                <button
                  onClick={() => setIsChangePinOpen(true)}
                  className="w-full flex items-center justify-between py-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <SettingsIcon className="w-4 h-4" />
                    <span>Change PIN</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>

                <button
                  onClick={handleRequestPinReset}
                  className="w-full flex items-center justify-between py-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <InfoIcon className="w-4 h-4" />
                    <span>Request PIN Reset</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Main;
