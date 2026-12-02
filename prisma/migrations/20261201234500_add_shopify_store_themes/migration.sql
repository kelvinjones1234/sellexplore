-- CreateEnum
CREATE TYPE "StoreThemeStatus" AS ENUM ('PUBLISHED', 'DRAFT', 'ARCHIVED');

-- CreateTable
CREATE TABLE "store_themes" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "template_slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "StoreThemeStatus" NOT NULL DEFAULT 'DRAFT',
    "engine_version" INTEGER NOT NULL DEFAULT 1,
    "schema_version" INTEGER NOT NULL DEFAULT 1,
    "settings_data" JSONB NOT NULL DEFAULT '{}',
    "navigation" JSONB NOT NULL DEFAULT '[]',
    "header_group" JSONB NOT NULL DEFAULT '{}',
    "footer_group" JSONB NOT NULL DEFAULT '{}',
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_themes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_theme_pages" (
    "id" TEXT NOT NULL,
    "store_theme_id" TEXT NOT NULL,
    "page_key" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "is_custom" BOOLEAN NOT NULL DEFAULT false,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "template_json" JSONB NOT NULL DEFAULT '{}',
    "schema_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_theme_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_theme_versions" (
    "id" TEXT NOT NULL,
    "store_theme_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL DEFAULT 1,
    "settings_data" JSONB NOT NULL,
    "navigation" JSONB NOT NULL DEFAULT '[]',
    "header_group" JSONB NOT NULL DEFAULT '{}',
    "footer_group" JSONB NOT NULL DEFAULT '{}',
    "pages" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_theme_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_themes_store_id_status_idx" ON "store_themes"("store_id", "status");

-- CreateIndex
CREATE INDEX "store_themes_store_id_updated_at_idx" ON "store_themes"("store_id", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "store_themes_template_slug_idx" ON "store_themes"("template_slug");

-- Enforce at most one PUBLISHED theme per store
CREATE UNIQUE INDEX "store_themes_one_published_per_store_idx" ON "store_themes"("store_id") WHERE "status" = 'PUBLISHED';

-- CreateIndex
CREATE INDEX "store_theme_pages_store_theme_id_is_custom_idx" ON "store_theme_pages"("store_theme_id", "is_custom");

-- CreateIndex
CREATE UNIQUE INDEX "store_theme_pages_store_theme_id_page_key_key" ON "store_theme_pages"("store_theme_id", "page_key");

-- CreateIndex
CREATE UNIQUE INDEX "store_theme_pages_store_theme_id_route_key" ON "store_theme_pages"("store_theme_id", "route");

-- CreateIndex
CREATE INDEX "store_theme_versions_store_theme_id_created_at_idx" ON "store_theme_versions"("store_theme_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "store_themes" ADD CONSTRAINT "store_themes_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_theme_pages" ADD CONSTRAINT "store_theme_pages_store_theme_id_fkey" FOREIGN KEY ("store_theme_id") REFERENCES "store_themes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_theme_versions" ADD CONSTRAINT "store_theme_versions_store_theme_id_fkey" FOREIGN KEY ("store_theme_id") REFERENCES "store_themes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
