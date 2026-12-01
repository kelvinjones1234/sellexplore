const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminSubscriptionsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading subscriptions"
      className="space-y-5"
    >
      {/* AdminPageHeader with action group */}
      <section className="flex gap-3 flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 min-w-0">
          <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-72 max-w-full rounded-[6px] ${pulse}`} />
        </div>
        <div className="flex items-center gap-2">
          <div className={`h-9 w-28 rounded-full ${pulse}`} />
        </div>
      </section>

      {/* KPI cards: 5 */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="dash-card p-3.5 space-y-3">
            <div className={`h-3.5 w-20 rounded ${pulse}`} />
            <div className={`h-7 w-14 rounded ${pulse}`} />
          </div>
        ))}
      </section>

      {/* Filters: search + selects */}
      <section className="dash-card p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className={`h-11 w-full rounded-[10px] md:col-span-5 ${pulse}`} />
          <div className={`h-11 w-full rounded-[10px] md:col-span-3 ${pulse}`} />
          <div className={`h-11 w-full rounded-[10px] md:col-span-3 ${pulse}`} />
          <div className="md:col-span-1 flex justify-end">
            <div className={`h-9 w-16 rounded-full ${pulse}`} />
          </div>
        </div>
      </section>

      {/* Desktop table (md+): 6 columns */}
      <div className="hidden md:block dash-card overflow-hidden">
        <div className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)] px-4 py-3 grid grid-cols-[2fr_1.6fr_1fr_1fr_1.3fr_0.8fr] gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`h-3 w-16 rounded ${pulse}`} />
          ))}
        </div>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="px-4 py-3.5 grid grid-cols-[2fr_1.6fr_1fr_1fr_1.3fr_0.8fr] gap-4 items-center border-b border-[var(--dash-border)] last:border-b-0"
          >
            <div className="space-y-2">
              <div className={`h-3.5 w-3/4 rounded ${pulse}`} />
              <div className={`h-3 w-1/2 rounded ${pulse}`} />
            </div>
            <div className="space-y-2">
              <div className={`h-3.5 w-3/4 rounded ${pulse}`} />
              <div className={`h-3 w-2/3 rounded ${pulse}`} />
            </div>
            <div className={`h-3.5 w-20 rounded ${pulse}`} />
            <div className={`h-5 w-16 rounded-full ${pulse}`} />
            <div className={`h-3.5 w-24 rounded ${pulse}`} />
            <div className={`h-8 w-20 rounded-full justify-self-end ${pulse}`} />
          </div>
        ))}
      </div>

      {/* Mobile cards (<md) */}
      <div className="md:hidden space-y-3">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="dash-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0 space-y-2">
                <div className={`h-3.5 w-3/5 rounded ${pulse}`} />
                <div className={`h-3 w-2/5 rounded ${pulse}`} />
              </div>
              <div className={`h-5 w-16 rounded-full ${pulse}`} />
            </div>
            <div className={`h-3 w-2/3 rounded ${pulse}`} />
            <div className="flex items-center gap-2 flex-wrap">
              <div className={`h-9 w-24 rounded-full ${pulse}`} />
              <div className={`h-9 w-20 rounded-full ${pulse}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Pagination footer */}
      <div className="flex items-center justify-between gap-3 dash-card px-4 py-3">
        <div className={`h-3.5 w-24 rounded ${pulse}`} />
        <div className="flex items-center gap-2">
          <div className={`h-9 w-20 rounded-full ${pulse}`} />
          <div className={`h-9 w-16 rounded-full ${pulse}`} />
        </div>
      </div>
    </div>
  );
}
