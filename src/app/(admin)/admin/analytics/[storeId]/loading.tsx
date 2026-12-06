export default function AdminStoreAnalyticsInspectorLoading() {
  return (
    <div
      role="status"
      aria-label="Loading store analytics inspector"
      className="space-y-4 sm:space-y-5 pb-[calc(env(safe-area-inset-bottom)+24px)] overflow-x-clip min-w-0"
    >
      {/* Inspector Header Banner Skeleton */}
      <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-full bg-[var(--dash-surface-inset)] shrink-0 animate-pulse motion-reduce:animate-none" />
            <div className="space-y-2 min-w-0 flex-1">
              <div className="h-6 w-48 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-4 w-64 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
          <div className="h-11 sm:h-10 w-52 rounded-full bg-[var(--dash-surface-inset)] shrink-0 animate-pulse motion-reduce:animate-none" />
        </div>

        {/* Pixel Status Row */}
        <div className="pt-3 border-t border-[#ebebeb] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-14 rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>

      {/* Range Pills Skeleton */}
      <div className="w-full sm:w-[300px] h-[50px] rounded-full border border-[#ebebeb] bg-[var(--dash-surface)] p-1 flex items-center gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex-1 h-10 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>

      {/* KPI Grid Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="col-span-2 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 sm:p-5 space-y-3">
          <div className="h-4 w-28 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-8 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-5 w-44 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-3 sm:p-4 space-y-2.5"
          >
            <div className="h-3.5 w-16 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-6 w-20 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        ))}
      </div>

      {/* Trend & Funnel Skeleton */}
      <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-3">
        <div className="h-5 w-40 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        <div className="h-[220px] w-full rounded-[12px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 h-64 animate-pulse motion-reduce:animate-none" />
        <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 h-64 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}
