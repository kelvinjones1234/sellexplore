export default function AdminAdPoolsLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-lg bg-[var(--dash-surface-subtle)]" />
          <div className="h-4 w-72 rounded-lg bg-[var(--dash-surface-subtle)]" />
        </div>
        <div className="h-10 w-36 rounded-lg bg-[var(--dash-surface-subtle)]" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="dash-card p-4 space-y-2">
            <div className="h-3 w-20 rounded bg-[var(--dash-surface-subtle)]" />
            <div className="h-7 w-24 rounded bg-[var(--dash-surface-subtle)]" />
          </div>
        ))}
      </div>

      <div className="dash-card p-4 h-16" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="dash-card p-5 h-44" />
        ))}
      </div>
    </div>
  );
}
