-- CreateTable: product_slug_history for 301 redirects when a product is renamed
CREATE TABLE "product_slug_history" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_slug_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "product_slug_history_store_id_slug_key" ON "product_slug_history"("store_id", "slug");

-- CreateIndex
CREATE INDEX "product_slug_history_product_id_idx" ON "product_slug_history"("product_id");

-- CreateIndex: fast storefront catalog & availability queries
CREATE INDEX IF NOT EXISTS "products_storeId_availability_createdAt_idx"
    ON "products"("storeId", "availability", "createdAt");

-- AddForeignKey
ALTER TABLE "product_slug_history"
    ADD CONSTRAINT "product_slug_history_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_slug_history"
    ADD CONSTRAINT "product_slug_history_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Safely normalize any malformed or oversized existing product slugs and record
-- the previous slug in product_slug_history so zero existing URLs break.
DO $$
DECLARE
    r RECORD;
    normalized TEXT;
    candidate TEXT;
    collision BOOLEAN;
BEGIN
    FOR r IN
        SELECT "id", "storeId", "slug"
        FROM "products"
        WHERE "slug" !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
           OR char_length("slug") > 75
    LOOP
        normalized := regexp_replace(
            regexp_replace(
                lower(replace(r."slug", '&', ' and ')),
                '[^a-z0-9]+',
                '-',
                'g'
            ),
            '(^-+|-+$)',
            '',
            'g'
        );

        IF normalized IS NULL OR normalized = '' THEN
            normalized := 'product';
        END IF;

        IF char_length(normalized) > 65 THEN
            normalized := regexp_replace(left(normalized, 65), '-+$', '');
        END IF;

        candidate := normalized;

        SELECT EXISTS (
            SELECT 1 FROM "products" p
            WHERE p."storeId" = r."storeId" AND p."slug" = candidate AND p."id" <> r."id"
            UNION ALL
            SELECT 1 FROM "product_slug_history" h
            WHERE h."store_id" = r."storeId" AND h."slug" = candidate AND h."product_id" <> r."id"
        ) INTO collision;

        IF collision THEN
            candidate := left(normalized, 58) || '-' || substr(md5(r."id"), 1, 6);
        END IF;

        IF candidate <> r."slug" THEN
            INSERT INTO "product_slug_history" ("id", "store_id", "product_id", "slug")
            VALUES (
                'hist_' || substr(md5(random()::text || clock_timestamp()::text || r."id"), 1, 20),
                r."storeId",
                r."id",
                r."slug"
            )
            ON CONFLICT ("store_id", "slug") DO NOTHING;

            UPDATE "products"
            SET "slug" = candidate
            WHERE "id" = r."id";
        END IF;
    END LOOP;
END $$;
