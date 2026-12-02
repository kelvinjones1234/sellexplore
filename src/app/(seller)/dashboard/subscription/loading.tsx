export default function SubscriptionLoading() {
  return (
    <div
      role="status"
      aria-label="Loading subscription plans"
      className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 md:space-y-5"
    >
      {/* Header Skeleton */}
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-72 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>

      {/* Current Plan Summary Skeleton */}
      <div className="dash-card shadow-none p-4 sm:p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none shrink-0" />
          <div className="space-y-2">
            <div className="h-3.5 w-28 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-24 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3.5 w-52 max-w-full rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
        <div className="h-14 w-full lg:w-72 rounded-[10px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none shrink-0" />
      </div>

      {/* Plan Cards Section Skeleton */}
      <div className="space-y-3.5">
        <div className="space-y-1.5">
          <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-4 w-80 max-w-full rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="dash-card shadow-none p-4 sm:p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-[10px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-20 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                </div>
              </div>
              <div className="h-7 w-28 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="space-y-2.5 pt-4 border-t border-[var(--dash-border)]">
                {[0, 1, 2, 3, 4].map((row) => (
                  <div
                    key={row}
                    className="h-3.5 w-full rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
                  />
                ))}
              </div>
              <div className="h-10 w-full rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Support Card Skeleton */}
      <div className="dash-card shadow-none p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="space-y-1.5 flex-1">
          <div className="h-4 w-40 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-3.5 w-72 max-w-full rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="h-9 w-full sm:w-36 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none shrink-0" />
      </div>
    </div>
  );
}
