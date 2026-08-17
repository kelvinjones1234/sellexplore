"use client";

import React, { useEffect, useState } from "react";

type PaystackOnSuccess = (response: {
  reference: string;
  status: string;
}) => void;

interface PaystackButtonProps {
  email: string;
  amount: number;
  text?: string;
  className?: string;
  disabled?: boolean;
  metadata?: Record<string, unknown>;
  onSuccess: PaystackOnSuccess;
  onClose?: () => void;
  onError?: (message: string) => void;
  children?: React.ReactNode;
  /**
   * Optional server-side transaction initializer. When provided, it is
   * called before the Paystack popup opens and must return the transaction
   * reference created on the server (so subaccount splits apply). Falls back
   * to a client-generated reference when omitted.
   */
  initializeTransaction?: () => Promise<string>;
}

interface PaystackHandler {
  openIframe: () => void;
}

interface PaystackPop {
  setup: (config: {
    key: string;
    email: string;
    amount: number;
    ref?: string;
    metadata?: Record<string, unknown>;
    callback: (response: { reference: string; status: string }) => void;
    onClose: () => void;
  }) => PaystackHandler;
}

const SCRIPT_SRC = "https://js.paystack.co/v2/inline.js";

function loadPaystack(): Promise<PaystackPop | null> {
  return new Promise((resolve) => {
    const existing = document.getElementById("paystack-inline-js");
    if (existing) {
      if (window.PaystackPop) return resolve(window.PaystackPop ?? null);
      existing.addEventListener("load", () => resolve(window.PaystackPop ?? null));
      return;
    }

    const script = document.createElement("script");
    script.id = "paystack-inline-js";
    script.src = SCRIPT_SRC;
    script.onload = () => resolve(window.PaystackPop ?? null);
    script.onerror = () => resolve(null);
    document.body.appendChild(script);
  });
}

declare global {
  interface Window {
    PaystackPop?: PaystackPop;
  }
}

export default function PaystackButton({
  email,
  amount,
  text = "Pay & Place Order",
  className = "",
  disabled = false,
  metadata,
  onSuccess,
  onClose,
  onError,
  children,
  initializeTransaction,
}: PaystackButtonProps) {
  const [ready, setReady] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadPaystack().then((pop) => {
      if (mounted) setReady(Boolean(pop));
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleClick = async () => {
    if (!window.PaystackPop || processing) return;

    const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
    if (!publicKey) {
      console.error("NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY is not set.");
      return;
    }

    setProcessing(true);

    let reference = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    try {
      if (initializeTransaction) {
        reference = await initializeTransaction();
      }
    } catch (err) {
      console.error("Failed to initialize transaction:", err);
      setProcessing(false);
      onError?.(err instanceof Error ? err.message : "Payment could not be initialized.");
      return;
    }

    const handler = window.PaystackPop.setup({
      key: publicKey,
      email: email || "customer@example.com",
      amount: Math.round(amount),
      ref: reference,
      metadata,
      callback: (response) => {
        setProcessing(false);
        onSuccess(response);
      },
      onClose: () => {
        setProcessing(false);
        onClose?.();
      },
    });
    handler.openIframe();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || !ready || processing}
      className={className}
    >
      {children || (processing ? "Processing..." : ready ? text : "Loading...")}
    </button>
  );
}