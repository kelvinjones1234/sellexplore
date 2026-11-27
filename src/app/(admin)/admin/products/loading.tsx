import PageLoader from "@/src/components/page-loader";

export default function AdminProductsLoading() {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-[8px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-80 max-w-full rounded-[6px] bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none" />
      </div>

      <div className="dash-card overflow-hidden">
        <PageLoader
          message="Loading products catalog..."
          className="min-h-[320px] bg-transparent"
        />
      </div>
    </div>
  );
}
