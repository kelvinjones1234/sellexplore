export default function AdminAdPoolDetailLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-64 rounded-lg bg-[var(--dash-surface-subtle)]" />
        <div className="h-9 w-28 rounded-lg bg-[var(--dash-surface-subtle)]" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 dash-card p-5 h-48" />
        <div className="lg:col-span-4 dash-card p-5 h-48" />
      </div>

      <div className="dash-card p-5 h-32" />
      <div className="dash-card p-5 h-56" />
    </div>
  );
}
