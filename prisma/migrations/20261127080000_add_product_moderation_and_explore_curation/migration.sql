-- CreateTable
CREATE TABLE "explore_categories" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "icon" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "explore_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "explore_categories_slug_key" ON "explore_categories"("slug");

-- CreateIndex
CREATE INDEX "explore_categories_is_active_sort_order_idx" ON "explore_categories"("is_active", "sort_order");

-- AlterTable: Store Spotlight fields
ALTER TABLE "Store"
  ADD COLUMN "is_featured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "featured_order" INTEGER,
  ADD COLUMN "featured_until" TIMESTAMP(3);

CREATE INDEX "Store_is_featured_idx" ON "Store"("is_featured");
CREATE INDEX "Store_featured_until_idx" ON "Store"("featured_until");
CREATE INDEX "Store_is_featured_featured_until_featured_order_idx" ON "Store"("is_featured", "featured_until", "featured_order");

-- AlterTable: Product moderation, Spotlight, and Explore category mapping
ALTER TABLE "products"
  ADD COLUMN "admin_unlisted_at" TIMESTAMP(3),
  ADD COLUMN "admin_unlisted_reason" TEXT,
  ADD COLUMN "admin_unlisted_by_id" TEXT,
  ADD COLUMN "is_featured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "featured_order" INTEGER,
  ADD COLUMN "featured_until" TIMESTAMP(3),
  ADD COLUMN "explore_category_id" TEXT;

CREATE INDEX "products_admin_unlisted_at_idx" ON "products"("admin_unlisted_at");
CREATE INDEX "products_admin_unlisted_by_id_idx" ON "products"("admin_unlisted_by_id");
CREATE INDEX "products_is_featured_idx" ON "products"("is_featured");
CREATE INDEX "products_featured_until_idx" ON "products"("featured_until");
CREATE INDEX "products_explore_category_id_idx" ON "products"("explore_category_id");
CREATE INDEX "products_admin_unlisted_at_availability_createdAt_idx" ON "products"("admin_unlisted_at", "availability", "createdAt" DESC);
CREATE INDEX "products_is_featured_featured_until_featured_order_idx" ON "products"("is_featured", "featured_until", "featured_order");

-- AddForeignKey
ALTER TABLE "products"
  ADD CONSTRAINT "products_admin_unlisted_by_id_fkey"
  FOREIGN KEY ("admin_unlisted_by_id") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products"
  ADD CONSTRAINT "products_explore_category_id_fkey"
  FOREIGN KEY ("explore_category_id") REFERENCES "explore_categories"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill is_featured from existing adminFeatured flags
UPDATE "Store" SET "is_featured" = "adminFeatured" WHERE "adminFeatured" = true;
UPDATE "products" SET "is_featured" = "adminFeatured" WHERE "adminFeatured" = true;

-- Seed initial ExploreCategory rows from existing Niche table
INSERT INTO "explore_categories" (
  "id",
  "name",
  "slug",
  "description",
  "sort_order",
  "is_active",
  "created_at",
  "updated_at"
)
SELECT
  gen_random_uuid()::text,
  TRIM("name"),
  TRIM(BOTH '-' FROM REGEXP_REPLACE(LOWER(TRIM("name")), '[^a-z0-9]+', '-', 'g')),
  NULLIF(TRIM("description"), ''),
  (ROW_NUMBER() OVER (ORDER BY "name" ASC) - 1)::int,
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Niche"
WHERE TRIM(BOTH '-' FROM REGEXP_REPLACE(LOWER(TRIM("name")), '[^a-z0-9]+', '-', 'g')) <> ''
ON CONFLICT ("slug") DO NOTHING;
