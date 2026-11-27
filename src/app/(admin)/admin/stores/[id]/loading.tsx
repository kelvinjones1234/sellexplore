import PageLoader from "@/src/components/page-loader";

export default function AdminStoreDetailLoading() {
  return (
    <div className="space-y-4 md:space-y-5">
      <div className="space-y-2">
        <div className="h-4 w-28 rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        <div className="h-7 w-56 rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>

      <div className="dash-card overflow-hidden">
        <PageLoader
          message="Loading store details..."
          className="min-h-[320px] bg-transparent"
        />
      </div>
    </div>
  );
}
