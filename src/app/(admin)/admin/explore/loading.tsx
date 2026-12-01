const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminExploreLoading() {
  return (
    <div
      role="status"
      aria-label="Loading Explore curation"
      className="space-y-4"
    >
      {/* AdminPageHeader with action button */}
      <section className="flex gap-3 flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 min-w-0">
          <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-80 max-w-full rounded-[6px] ${pulse}`} />
        </div>
        <div className={`h-9 w-36 rounded-full ${pulse}`} />
      </section>

      {/* Segmented tabs (5) + tab-row action */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-[16px] sm:rounded-full dash-card">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={`h-9 w-28 rounded-full ${pulse}`} />
            ))}
          </div>
        </div>

        {/* Hero & Layout form (default tab): card stack */}
        <div className="space-y-5">
          <div className="dash-card p-5 space-y-4">
            <div className={`h-5 w-48 rounded ${pulse}`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={`h-11 w-full rounded-[10px] ${pulse}`} />
              <div className={`h-11 w-full rounded-[10px] ${pulse}`} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={`h-11 w-full rounded-[10px] ${pulse}`} />
              ))}
            </div>
          </div>

          <div className="dash-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className={`h-5 w-44 rounded ${pulse}`} />
              <div className={`h-3.5 w-56 max-w-full rounded ${pulse}`} />
            </div>
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-[12px] border border-[var(--dash-border)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`h-8 w-8 shrink-0 rounded-full ${pulse}`} />
                  <div className="space-y-2 min-w-0">
                    <div className={`h-3.5 w-40 rounded ${pulse}`} />
                    <div className={`h-3 w-64 max-w-full rounded ${pulse}`} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
                  <div className={`h-8 w-20 rounded-full ${pulse}`} />
                  <div className={`h-8 w-8 rounded-full ${pulse}`} />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <div className={`h-10 w-28 rounded-full ${pulse}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
