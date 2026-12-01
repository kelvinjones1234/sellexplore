const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminUserDetailLoading() {
  return (
    <div
      role="status"
      aria-label="Loading user details"
      className="space-y-4 md:space-y-5"
    >
      {/* AdminPageHeader with back button, title, subtitle and actions */}
      <section className="flex gap-3 flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`h-9 w-9 shrink-0 rounded-full ${pulse}`} />
          <div className="space-y-2 min-w-0">
            <div className={`h-7 w-56 rounded-[8px] ${pulse}`} />
            <div className={`h-4 w-44 max-w-full rounded-[6px] ${pulse}`} />
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`h-9 w-28 rounded-full ${pulse}`} />
          <div className={`h-9 w-32 rounded-full ${pulse}`} />
        </div>
      </section>

      {/* KPI strip: 4 cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-card p-4 space-y-3">
            <div className={`h-3.5 w-20 rounded ${pulse}`} />
            <div className={`h-7 w-20 rounded ${pulse}`} />
            <div className={`h-3 w-28 rounded ${pulse}`} />
          </div>
        ))}
      </section>

      {/* Profile + Storefront cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="dash-card p-4 sm:p-5 space-y-3">
          <div className={`h-5 w-32 rounded ${pulse}`} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="space-y-2">
                <div className={`h-3 w-20 rounded ${pulse}`} />
                <div className={`h-4 w-40 max-w-full rounded ${pulse}`} />
              </div>
            ))}
          </div>
        </div>

        <div className="dash-card p-4 sm:p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className={`h-5 w-36 rounded ${pulse}`} />
            <div className={`h-4 w-48 max-w-full rounded ${pulse}`} />
            <div className="flex flex-wrap gap-2">
              <div className={`h-6 w-20 rounded-full ${pulse}`} />
              <div className={`h-6 w-24 rounded-full ${pulse}`} />
              <div className={`h-6 w-24 rounded-full ${pulse}`} />
            </div>
          </div>
          <div className={`h-4 w-40 rounded ${pulse}`} />
        </div>
      </section>

      {/* Audit trail */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className={`h-5 w-32 rounded ${pulse}`} />
          <div className={`h-4 w-24 rounded ${pulse}`} />
        </div>
        <div className="dash-card overflow-hidden divide-y divide-[var(--dash-border)]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="p-4 space-y-2">
              <div className={`h-3.5 w-40 rounded ${pulse}`} />
              <div className={`h-12 w-full rounded-[8px] ${pulse}`} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
