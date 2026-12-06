-- Strictly additive migration for Wholesale 1-Click Catalog Clone & Live Stock Sync.
-- Never emits DROP statements.

-- CreateEnum: WholesaleMarkupType
DO $$
BEGIN
  CREATE TYPE "WholesaleMarkupType" AS ENUM ('FIXED', 'PERCENT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum: WholesaleLinkStatus
DO $$
BEGIN
  CREATE TYPE "WholesaleLinkStatus" AS ENUM ('ACTIVE', 'PAUSED', 'REVOKED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable: Store wholesale opt-in fields
ALTER TABLE "Store"
  ADD COLUMN IF NOT EXISTS "is_wholesale_source" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "wholesale_code" TEXT,
  ADD COLUMN IF NOT EXISTS "wholesale_note" TEXT;

-- AlterTable: Product wholesale clone & sync fields
ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "allow_reseller_clone" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "wholesale_price" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "source_product_id" TEXT,
  ADD COLUMN IF NOT EXISTS "source_store_id" TEXT,
  ADD COLUMN IF NOT EXISTS "sync_stock" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "sync_price" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "markup_type_override" "WholesaleMarkupType",
  ADD COLUMN IF NOT EXISTS "markup_value_override" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "last_synced_at" TIMESTAMP(3);

-- CreateTable: wholesale_reseller_links
CREATE TABLE IF NOT EXISTS "wholesale_reseller_links" (
  "id" TEXT NOT NULL,
  "wholesaler_store_id" TEXT NOT NULL,
  "reseller_store_id" TEXT NOT NULL,
  "markup_type" "WholesaleMarkupType" NOT NULL DEFAULT 'FIXED',
  "markup_value" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "round_to" INTEGER NOT NULL DEFAULT 0,
  "auto_sync_stock" BOOLEAN NOT NULL DEFAULT true,
  "auto_sync_price" BOOLEAN NOT NULL DEFAULT false,
  "status" "WholesaleLinkStatus" NOT NULL DEFAULT 'ACTIVE',
  "last_synced_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "wholesale_reseller_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: Product wholesale lookup & idempotent partial unique index
CREATE INDEX IF NOT EXISTS "products_source_product_id_idx"
  ON "products"("source_product_id");

CREATE INDEX IF NOT EXISTS "products_storeId_source_store_id_idx"
  ON "products"("storeId", "source_store_id");

CREATE UNIQUE INDEX IF NOT EXISTS "products_storeId_source_product_id_partial_key"
  ON "products"("storeId", "source_product_id")
  WHERE "source_product_id" IS NOT NULL;

-- CreateIndex: wholesale_reseller_links constraints & lookup indexes
CREATE UNIQUE INDEX IF NOT EXISTS "wholesale_reseller_links_wholesaler_store_id_reseller_store_id_key"
  ON "wholesale_reseller_links"("wholesaler_store_id", "reseller_store_id");

CREATE INDEX IF NOT EXISTS "wholesale_reseller_links_wholesaler_store_id_status_idx"
  ON "wholesale_reseller_links"("wholesaler_store_id", "status");

CREATE INDEX IF NOT EXISTS "wholesale_reseller_links_reseller_store_id_status_idx"
  ON "wholesale_reseller_links"("reseller_store_id", "status");

-- AddForeignKey: products.source_product_id -> products.id (SET NULL)
DO $$
BEGIN
  ALTER TABLE "products"
    ADD CONSTRAINT "products_source_product_id_fkey"
    FOREIGN KEY ("source_product_id") REFERENCES "products"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey: products.source_store_id -> Store.id (SET NULL)
DO $$
BEGIN
  ALTER TABLE "products"
    ADD CONSTRAINT "products_source_store_id_fkey"
    FOREIGN KEY ("source_store_id") REFERENCES "Store"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey: wholesale_reseller_links.wholesaler_store_id -> Store.id (CASCADE)
DO $$
BEGIN
  ALTER TABLE "wholesale_reseller_links"
    ADD CONSTRAINT "wholesale_reseller_links_wholesaler_store_id_fkey"
    FOREIGN KEY ("wholesaler_store_id") REFERENCES "Store"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey: wholesale_reseller_links.reseller_store_id -> Store.id (CASCADE)
DO $$
BEGIN
  ALTER TABLE "wholesale_reseller_links"
    ADD CONSTRAINT "wholesale_reseller_links_reseller_store_id_fkey"
    FOREIGN KEY ("reseller_store_id") REFERENCES "Store"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
