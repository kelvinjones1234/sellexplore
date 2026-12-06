-- Strictly additive migration for Admin Wholesale Phase 1 (admin-controlled wholesaler approval).
-- Never emits DROP statements.

-- AlterTable: Store wholesaler approval fields
ALTER TABLE "Store"
  ADD COLUMN IF NOT EXISTS "is_approved_wholesaler" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "wholesale_approved_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "wholesale_approved_by" TEXT;

-- One-time additive backfill ONLY for existing stores already flagged is_wholesale_source = true
UPDATE "Store"
SET
  "is_approved_wholesaler" = true,
  "wholesale_approved_at" = COALESCE("wholesale_approved_at", NOW())
WHERE "is_wholesale_source" = true
  AND "is_approved_wholesaler" = false;

-- CreateIndex: fast admin directory & wholesale eligibility lookups
CREATE INDEX IF NOT EXISTS "Store_is_approved_wholesaler_is_wholesale_source_idx"
  ON "Store"("is_approved_wholesaler", "is_wholesale_source");
