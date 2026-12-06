export default function SellerWholesaleLoading() {
  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 pt-4 md:pt-7 pb-[calc(32px+env(safe-area-inset-bottom))] space-y-5 md:space-y-6">
      {/* Header + Segmented Pill Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-2 min-w-0">
          <div className="h-6 w-32 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-4 w-72 max-w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
        </div>

        <div className="w-full sm:w-72 grid grid-cols-2 gap-1 p-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] shrink-0">
          <div className="h-10 sm:h-8 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-10 sm:h-8 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
        </div>
      </div>

      {/* 4-Card KPI Strip Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="dash-card !shadow-none p-4 sm:p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="h-3 w-20 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-4 w-4 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-6 w-16 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="pt-2 border-t border-[var(--dash-border)]">
              <div className="h-3 w-24 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>

      {/* Unified Channel 2-Pane Skeleton */}
      <div className="dash-card !shadow-none overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div className="space-y-2 flex-1 min-w-0">
            <div className="h-5 w-48 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3.5 w-80 max-w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-6 w-11 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none shrink-0" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--dash-border)]">
          <div className="lg:col-span-7 p-4 sm:p-5 space-y-4">
            <div className="space-y-2">
              <div className="h-4 w-36 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-64 max-w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-16 w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="h-10 w-full sm:w-40 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-10 w-full sm:w-40 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>

          <div className="lg:col-span-5 p-4 sm:p-5 space-y-3.5">
            <div className="h-4 w-32 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-10 w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="h-16 w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            <div className="h-9 w-28 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      </div>

      {/* Pricing Ledger Skeleton: Mobile Rows + Desktop Table */}
      <div className="dash-card !shadow-none overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[var(--dash-border)] space-y-4">
          <div className="space-y-2">
            <div className="h-5 w-48 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3.5 w-72 max-w-full rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5">
              <div className="h-8 w-16 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-8 w-20 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
              <div className="h-8 w-20 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-9 w-full md:w-64 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>

        {/* Mobile rows */}
        <div className="md:hidden divide-y divide-[var(--dash-border)]">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="h-4 w-3/4 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3 w-1/2 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="h-6 w-11 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none shrink-0" />
              </div>
              <div className="h-10 w-full rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
            </div>
          ))}
        </div>

        {/* Desktop table rows */}
        <div className="hidden md:block">
          <div className="h-10 bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]" />
          <div className="divide-y divide-[var(--dash-border)]">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="px-4 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                  <div className="h-4 w-44 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="h-4 w-20 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                <div className="h-4 w-12 rounded-full bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                <div className="h-9 w-48 rounded-[10px] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
                <div className="h-6 w-11 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
