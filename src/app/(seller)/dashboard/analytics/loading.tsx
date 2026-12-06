const BAR_HEIGHTS = [
  16, 12, 10, 8, 8, 12, 20, 32, 46, 54, 62, 70, 78, 72, 64, 58, 66, 74, 82, 88,
  76, 56, 38, 22,
];

export default function SellerAnalyticsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading analytics"
      className="w-full max-w-[1200px] mx-auto px-3 sm:px-6 pt-3 sm:pt-5 md:pt-7 pb-[calc(env(safe-area-inset-bottom)+28px)] space-y-4 sm:space-y-5 overflow-x-clip"
    >
      {/* Unified Executive Command Header */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="h-7 w-28 rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-4 w-52 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-11 sm:h-10 w-20 sm:w-28 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>

        {/* Segmented Date-Range Control */}
        <div className="w-full sm:w-[340px] h-[50px] rounded-full border border-[#ebebeb] bg-[var(--dash-surface)] p-1 flex items-center gap-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex-1 h-10 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>

      {/* Quick-Jump Section Rail */}
      <div className="-mx-3 px-3 sm:-mx-6 sm:px-6 py-2 border-b border-[#ebebeb] flex items-center gap-1.5 overflow-hidden">
        {[74, 82, 68, 66, 78, 76, 64].map((w, i) => (
          <div
            key={i}
            style={{ width: `${w}px` }}
            className="h-10 sm:h-9 rounded-full bg-[var(--dash-surface-inset)] shrink-0 animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>

      {/* 7-Metric Mobile-First KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {/* Hero Revenue (Paid) */}
        <div className="col-span-2 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-28 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-12 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-8 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="pt-2.5 border-t border-[#ebebeb] flex items-center gap-2">
            <div className="h-5 w-24 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-5 w-28 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>

        {/* 6 Standard KPI Cards */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-3 sm:p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-16 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-3.5 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="h-6 w-16 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-5 w-10 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>

      {/* Trend Chart Card */}
      <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-4 w-24 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="h-12 w-full sm:w-[320px] rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          <div className="h-10 w-44 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="h-[60px] w-full rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
        <div className="h-[220px] w-full rounded-[12px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>

      {/* Conversion Funnel + Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        <div className="dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-5 w-20 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-4 w-64 max-w-full rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="space-y-3">
            {[100, 74, 48, 32, 18].map((pct, i) => (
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
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1.5">
              <div className="h-5 w-36 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-52 max-w-full rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-5 w-20 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-11 w-full rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] animate-pulse motion-reduce:animate-none" />
          <div className="h-[112px] w-full flex items-end gap-[2px] sm:gap-1 pt-2">
            {BAR_HEIGHTS.map((h, i) => (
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
    </div>
  );
}
