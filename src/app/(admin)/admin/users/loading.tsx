const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminUsersLoading() {
  return (
    <div
      role="status"
      aria-label="Loading users directory"
      className="space-y-4"
    >
      {/* AdminPageHeader: title + subtitle */}
      <section className="flex gap-3 items-center justify-between">
        <div className="space-y-2 min-w-0">
          <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-80 max-w-full rounded-[6px] ${pulse}`} />
        </div>
      </section>

      {/* 4-card Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-card p-3.5 sm:p-4 space-y-2.5">
            <div className={`h-3 w-20 rounded ${pulse}`} />
            <div className={`h-7 w-14 rounded ${pulse}`} />
            <div className={`h-3 w-28 rounded ${pulse}`} />
          </div>
        ))}
      </section>

      {/* Toolbar: search + 2 filters + count line */}
      <div className="dash-card p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-12 w-full rounded-[10px] ${pulse}`} />
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className={`h-3.5 w-28 rounded ${pulse}`} />
        </div>
      </div>

      {/* Desktop table (lg+): 6 columns */}
      <div className="hidden lg:block dash-card overflow-hidden">
        <div className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)] px-4 py-3 grid grid-cols-[2.2fr_1fr_1.8fr_1fr_0.9fr_0.6fr] gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`h-3 w-14 rounded ${pulse}`} />
          ))}
        </div>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="px-4 py-3.5 grid grid-cols-[2.2fr_1fr_1.8fr_1fr_0.9fr_0.6fr] gap-4 items-center border-b border-[var(--dash-border)] last:border-b-0"
          >
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-full shrink-0 ${pulse}`} />
              <div className="space-y-2 flex-1 min-w-0">
                <div className={`h-3.5 w-3/4 rounded ${pulse}`} />
                <div className={`h-3 w-1/2 rounded ${pulse}`} />
              </div>
            </div>
            <div className={`h-5 w-16 rounded-full ${pulse}`} />
            <div className="space-y-2">
              <div className={`h-3.5 w-3/4 rounded ${pulse}`} />
              <div className={`h-3 w-1/2 rounded ${pulse}`} />
            </div>
            <div className={`h-3.5 w-24 rounded ${pulse}`} />
            <div className={`h-3.5 w-20 rounded ${pulse}`} />
            <div className={`h-9 w-9 justify-self-end rounded-full ${pulse}`} />
          </div>
        ))}
      </div>

      {/* Mobile / tablet cards (<lg) */}
      <div className="lg:hidden space-y-2.5">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="dash-card p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className={`w-8 h-8 rounded-full shrink-0 ${pulse}`} />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className={`h-3.5 w-3/5 rounded ${pulse}`} />
                  <div className={`h-3 w-2/5 rounded ${pulse}`} />
                </div>
              </div>
              <div className={`h-5 w-16 rounded-full ${pulse}`} />
            </div>
            <div className="space-y-2">
              <div className={`h-3 w-2/3 rounded ${pulse}`} />
              <div className={`h-3 w-1/2 rounded ${pulse}`} />
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-[var(--dash-border)]">
              <div className={`h-9 w-24 rounded-full ${pulse}`} />
              <div className={`h-9 w-24 rounded-full ml-auto ${pulse}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Pagination footer */}
      <div className="dash-card px-4 py-3 flex items-center justify-between gap-3">
        <div className={`h-3.5 w-24 rounded ${pulse}`} />
        <div className="flex items-center gap-2">
          <div className={`h-9 w-20 rounded-full ${pulse}`} />
          <div className={`h-9 w-16 rounded-full ${pulse}`} />
        </div>
      </div>
    </div>
  );
}
