-- Add a public slug to product categories.
-- Phase 1: add column (nullable so existing rows can be backfilled).
ALTER TABLE "categories" ADD COLUMN "slug" TEXT;

-- Phase 2: backfill from the category name; a short id suffix guarantees
-- uniqueness across any rows that slugify to the same value.
UPDATE "categories"
SET "slug" = LOWER(REGEXP_REPLACE(TRIM("name"), '[^a-z0-9]+', '-', 'gi')) || '-' || LEFT("id", 8)
WHERE "slug" IS NULL;

-- Phase 3: enforce non-nullable + per-store uniqueness.
ALTER TABLE "categories" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "categories_storeId_slug_key" ON "categories"("storeId", "slug");