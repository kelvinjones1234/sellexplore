export default function SellerAnalyticsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading analytics"
      className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 space-y-4 md:space-y-5"
    >
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-64 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-10 w-20 shrink-0 rounded-full bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-card shadow-none p-3 sm:p-4 space-y-3">
            <div className="h-3.5 w-20 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-24 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
          </div>
        ))}
      </div>
      <div className="dash-card shadow-none p-4 space-y-3">
        <div className="h-5 w-40 rounded bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        <div className="h-[216px] w-full rounded-[14px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}
