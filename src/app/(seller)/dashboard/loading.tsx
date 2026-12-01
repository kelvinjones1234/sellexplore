export default function SellerDashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading store dashboard"
      className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 space-y-4 md:space-y-5"
    >
      {/* Header + Timeframe Pill Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-4 w-72 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="h-10 w-56 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>

      {/* 4 KPI Cards Skeleton */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-card p-3.5 sm:p-4 space-y-3">
            <div className="h-3.5 w-20 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-24 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3.5 w-28 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        ))}
      </div>

      {/* Sales Trend Chart + Action Center Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 dash-card p-5 space-y-4">
          <div className="h-5 w-44 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-52 w-full rounded-[10px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="lg:col-span-5 dash-card p-5 space-y-3">
          <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-14 w-full rounded-[10px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-36 w-full rounded-[10px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
      </div>

      {/* Recent Orders + Top Products Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 dash-card p-4 space-y-3">
          <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 w-full rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
        <div className="lg:col-span-5 dash-card p-4 space-y-3">
          <div className="h-5 w-32 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 w-full rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
