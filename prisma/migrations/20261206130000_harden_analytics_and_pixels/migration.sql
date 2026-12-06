-- Strictly additive migration for Vendor Analytics Phase 1 hardening & Store Ad Pixels.
-- Never emits DROP statements.

-- AlterTable: Store optional ad pixel identifiers
ALTER TABLE "Store"
  ADD COLUMN IF NOT EXISTS "meta_pixel_id" TEXT,
  ADD COLUMN IF NOT EXISTS "tiktok_pixel_id" TEXT,
  ADD COLUMN IF NOT EXISTS "ga4_measurement_id" TEXT;

-- AlterTable: store_daily_metrics hourly (Africa/Lagos 0-23) rollup breakdown
ALTER TABLE "store_daily_metrics"
  ADD COLUMN IF NOT EXISTS "hourly_breakdown" JSONB NOT NULL DEFAULT '{}';

-- CreateTable: store_analytics_daily_dedupes (atomic session/visitor dedupe)
CREATE TABLE IF NOT EXISTS "store_analytics_daily_dedupes" (
  "store_id" TEXT NOT NULL,
  "bucket_date" DATE NOT NULL,
  "kind" TEXT NOT NULL,
  "dedupe_key" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "store_analytics_daily_dedupes_pkey" PRIMARY KEY ("store_id", "bucket_date", "kind", "dedupe_key")
);

-- CreateIndex: retention cleanup lookup by bucket_date
CREATE INDEX IF NOT EXISTS "store_analytics_daily_dedupes_bucket_date_idx"
  ON "store_analytics_daily_dedupes"("bucket_date");

-- AddForeignKey: store_analytics_daily_dedupes.store_id -> Store.id (CASCADE)
DO $$
BEGIN
  ALTER TABLE "store_analytics_daily_dedupes"
    ADD CONSTRAINT "store_analytics_daily_dedupes_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "Store"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
