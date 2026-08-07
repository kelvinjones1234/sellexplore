import React from "react";
import Link from "next/link";

const GetStarted = () => {
  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)] flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--color-brand-primary)]/10 text-[var(--color-brand-primary)] mb-5">
          <span className="text-2xl">⚡</span>
        </div>
        <h1 className="text-lg md:text-xl font-semibold tracking-tight text-[var(--color-text-primary)] mb-2">
          Let&apos;s set up your store
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed mb-6">
          Add your store details, create products, and start selling to your
          buyers.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/dashboard/store-details"
            className="inline-flex items-center justify-center px-4 py-3.5 bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white rounded-xl text-sm font-semibold transition-colors shadow-sm"
          >
            Set Up Store Details
          </Link>
          <Link
            href="/dashboard/product/add-product"
            className="inline-flex items-center justify-center px-4 py-3.5 bg-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] rounded-xl text-sm font-semibold transition-colors"
          >
            Add a Product
          </Link>
        </div>
      </div>
    </div>
  );
};

export default GetStarted;