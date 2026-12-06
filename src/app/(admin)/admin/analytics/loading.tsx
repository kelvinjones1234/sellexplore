const PEAK_BAR_HEIGHTS = [
  16, 12, 10, 8, 10, 14, 22, 34, 48, 56, 64, 72, 78, 70, 62, 58, 66, 76, 84, 88,
  74, 54, 36, 20,
];

export default function AdminAnalyticsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading platform analytics"
      className="space-y-4 sm:space-y-5 pb-[calc(env(safe-area-inset-bottom)+24px)] overflow-x-clip min-w-0"
    >
      {/* Header + Segmented Range Switcher */}
      <div className="space-y-3 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="h-7 w-44 rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-4 w-56 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-11 sm:h-10 w-24 rounded-full bg-[var(--dash-surface-inset)] shrink-0 animate-pulse motion-reduce:animate-none" />
        </div>

        <div className="w-full sm:w-[300px] h-[50px] rounded-full border border-[#ebebeb] bg-[var(--dash-surface)] p-1 flex items-center gap-1">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex-1 h-10 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>

      {/* Ingestion & Pixel Health Strip */}
      <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-3.5 sm:p-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-1.5 min-w-0">
            <div className="h-3 w-20 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-28 max-w-full rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        ))}
      </div>

      {/* Platform KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="col-span-2 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-28 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-12 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-8 w-40 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="pt-2.5 border-t border-[#ebebeb] flex items-center gap-2">
            <div className="h-5 w-28 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-24 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>

        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-3 sm:p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-20 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-3.5 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="h-6 w-16 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-5 w-10 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>

      {/* Platform Trend Chart */}
      <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-40 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-4 w-24 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="h-12 w-full sm:w-[320px] rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        <div className="h-[60px] w-full rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
        <div className="h-[220px] w-full rounded-[12px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>

      {/* Funnel + Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4">
          <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="space-y-3">
            {[100, 72, 46, 28, 16].map((pct, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-32 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                  <div className="h-3.5 w-16 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
                </div>
                <div className="h-2 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full rounded-full bg-[#d6d4d2] animate-pulse motion-reduce:animate-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-3.5">
          <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-[112px] w-full flex items-end gap-[2px] sm:gap-1 pt-2">
            {PEAK_BAR_HEIGHTS.map((h, i) => (
              <div
                key={i}
                style={{ height: `${h}px` }}
                className="flex-1 rounded-t-[4px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
          <div className="h-16 w-full rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
        </div>
      </div>

      {/* Store Leaderboard Tabs Skeleton */}
      <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="h-11 w-full sm:w-[320px] rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-10 w-36 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-20 w-full rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
