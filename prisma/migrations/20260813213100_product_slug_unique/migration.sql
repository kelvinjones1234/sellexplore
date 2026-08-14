-- Products now all carry a backfilled, unique-per-store slug. Enforce the
-- column as NOT NULL and add the composite unique index backing
-- @@unique([storeId, slug]).
ALTER TABLE "products" ALTER COLUMN "slug" SET NOT NULL;

CREATE UNIQUE INDEX "products_storeId_slug_key" ON "products"("storeId", "slug");