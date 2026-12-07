"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  PrinterIcon,
} from "@/src/components/icons";

export interface CopyInvoiceNumberButtonProps {
  invoiceNumber: string;
}

export function CopyInvoiceNumberButton({
  invoiceNumber,
}: CopyInvoiceNumberButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(invoiceNumber);
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser contexts.
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy invoice number ${invoiceNumber}`}
      className="print:hidden h-7 px-2 shrink-0 inline-flex items-center gap-1 rounded-[8px] bg-[#F4F5F7] hover:bg-[#E5E7EB] text-[11px] font-medium text-[#52525B] hover:text-[#111827] active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
    >
      {copied ? (
        <CheckIcon className="w-3 h-3 text-[#047857] shrink-0" />
      ) : (
        <CopyIcon className="w-3 h-3 shrink-0" />
      )}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export interface PrintInvoiceButtonProps {
  className?: string;
}

export function PrintInvoiceButton({ className }: PrintInvoiceButtonProps) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={
        className ??
        "h-10 sm:h-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-[12px] bg-[#FFFFFF] border border-[#D4D4D8] hover:bg-[#F4F5F7] text-[#111827] text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
      }
    >
      <PrinterIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
      <span>Print</span>
    </button>
  );
}

export interface DownloadPdfButtonProps {
  pdfHref: string;
  invoiceNumber?: string;
  className?: string;
  iconClassName?: string;
}

function resolveDownloadFilename(
  contentDisposition: string | null,
  invoiceNumber?: string,
): string {
  if (contentDisposition) {
    const match = /filename="([^"]+)"/i.exec(contentDisposition);
    if (match?.[1]) return match[1];
  }
  const safe = (invoiceNumber ?? "").replace(/[^\w-]/g, "");
  return safe ? `invoice-${safe}.pdf` : "invoice.pdf";
}

export function DownloadPdfButton({
  pdfHref,
  invoiceNumber,
  className,
  iconClassName = "w-4 h-4 shrink-0",
}: DownloadPdfButtonProps) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(pdfHref, {
        referrerPolicy: "no-referrer",
        credentials: "same-origin",
      });
      if (!response.ok) {
        throw new Error(`PDF request failed with status ${response.status}`);
      }
      const blob = await response.blob();
      const filename = resolveDownloadFilename(
        response.headers.get("content-disposition"),
        invoiceNumber,
      );
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      // Fall back to direct navigation if fetch/blob download fails.
      window.location.assign(pdfHref);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      aria-busy={downloading}
      className={
        className ??
        "w-full sm:w-auto sm:flex-1 h-11 px-4 inline-flex items-center justify-center gap-2 rounded-[12px] bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] disabled:bg-[#F4F5F7] disabled:text-[#52525B] disabled:border-[#E5E7EB] disabled:cursor-not-allowed text-[13px] font-semibold whitespace-nowrap active:scale-[0.96] disabled:active:scale-100 motion-reduce:active:scale-100 touch-manipulation transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
      }
    >
      {!downloading && <DownloadIcon className={iconClassName} />}
      <span>{downloading ? "Downloading..." : "Download PDF"}</span>
    </button>
  );
}

export interface BuyerInvoiceActionBarProps {
  pdfHref: string;
  invoiceNumber?: string;
  storeHomeHref: string;
}

export function BuyerInvoiceActionBar({
  pdfHref,
  invoiceNumber,
  storeHomeHref,
}: BuyerInvoiceActionBarProps) {
  return (
    <div className="print:hidden space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:gap-2.5">
      <DownloadPdfButton pdfHref={pdfHref} invoiceNumber={invoiceNumber} />

      <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex gap-2.5">
        <PrintInvoiceButton className="h-10 sm:h-11 px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-[12px] bg-[#FFFFFF] border border-[#D4D4D8] hover:bg-[#F4F5F7] text-[#111827] text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]" />

        <Link
          href={storeHomeHref}
          className="h-10 sm:h-11 px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-[12px] bg-[#FFFFFF] border border-[#D4D4D8] hover:bg-[#F4F5F7] text-[#111827] text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
        >
          <span>Back to Store</span>
        </Link>
      </div>
    </div>
  );
}
