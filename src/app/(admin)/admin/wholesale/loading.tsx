const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminWholesaleLoading() {
  return (
    <div
      role="status"
      aria-label="Loading wholesale overview"
      className="space-y-4 md:space-y-5 pb-[calc(20px+env(safe-area-inset-bottom))] min-w-0"
    >
      {/* Header */}
      <section className="space-y-2 min-w-0">
        <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
        <div className={`h-4 w-80 max-w-full rounded-[6px] ${pulse}`} />
      </section>

      {/* 4-Card KPI Strip (2-col on mobile, 4-col on desktop) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-card shadow-none p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className={`h-3 w-20 rounded ${pulse}`} />
              <div className={`h-4 w-4 rounded-full ${pulse}`} />
            </div>
            <div className={`h-7 w-16 rounded ${pulse}`} />
            <div className={`h-3 w-24 rounded ${pulse}`} />
          </div>
        ))}
      </section>

      {/* Promote Store Bar */}
      <div className="dash-card shadow-none p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className={`h-5 w-48 rounded ${pulse}`} />
          <div className={`h-9 w-24 rounded-full ${pulse}`} />
        </div>
        <div className={`h-12 w-full rounded-[10px] ${pulse}`} />
      </div>

      {/* Filter & Search Bar */}
      <div className="dash-card shadow-none p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`h-9 w-20 rounded-full ${pulse}`} />
          ))}
        </div>
        <div className={`h-12 w-full rounded-[10px] ${pulse}`} />
      </div>

      {/* Mobile Cards */}
      <div className="lg:hidden space-y-2.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="dash-card shadow-none p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className={`h-4 w-2/3 rounded ${pulse}`} />
                <div className={`h-3 w-1/3 rounded ${pulse}`} />
              </div>
              <div className={`h-5 w-20 rounded-full ${pulse}`} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((cell) => (
                <div key={cell} className={`h-9 rounded-[8px] ${pulse}`} />
              ))}
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-[var(--dash-border)]">
              <div className={`h-11 flex-1 rounded-full ${pulse}`} />
              <div className={`h-11 w-28 rounded-full ${pulse}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden lg:block dash-card shadow-none overflow-hidden">
        <div className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)] px-4 py-3 grid grid-cols-[2fr_1fr_0.8fr_0.9fr_0.8fr_1.3fr] gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`h-3 w-16 rounded ${pulse}`} />
          ))}
        </div>
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="px-4 py-3.5 grid grid-cols-[2fr_1fr_0.8fr_0.9fr_0.8fr_1.3fr] gap-4 items-center border-b border-[var(--dash-border)] last:border-b-0"
          >
            <div className="space-y-1.5">
              <div className={`h-4 w-3/5 rounded ${pulse}`} />
              <div className={`h-3 w-2/5 rounded ${pulse}`} />
            </div>
            <div className={`h-5 w-20 rounded-full ${pulse}`} />
            <div className={`h-4 w-12 rounded ${pulse}`} />
            <div className={`h-4 w-16 rounded ${pulse}`} />
            <div className={`h-4 w-10 rounded ${pulse}`} />
            <div className="flex justify-end gap-2">
              <div className={`h-9 w-20 rounded-full ${pulse}`} />
              <div className={`h-9 w-24 rounded-full ${pulse}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
