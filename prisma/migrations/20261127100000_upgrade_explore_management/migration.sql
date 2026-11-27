-- CreateEnum
CREATE TYPE "ExploreBannerPlacement" AS ENUM ('TOP_BAR', 'MID_PAGE', 'CATEGORY_HEADER');

-- AlterTable
ALTER TABLE "explore_categories"
ADD COLUMN "image_url" TEXT;

-- AlterTable
ALTER TABLE "explore_banners"
ADD COLUMN "cta_label" TEXT,
ADD COLUMN "placement" "ExploreBannerPlacement" NOT NULL DEFAULT 'MID_PAGE',
ADD COLUMN "starts_at" TIMESTAMP(3),
ADD COLUMN "ends_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "explore_config" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "hero_badge" TEXT,
    "hero_headline" TEXT NOT NULL DEFAULT 'sellexplore',
    "hero_subheadline" TEXT,
    "hero_search_placeholder" TEXT NOT NULL DEFAULT 'What are you shopping for today?',
    "hero_primary_cta_label" TEXT,
    "hero_primary_cta_url" TEXT,
    "hero_secondary_cta_label" TEXT,
    "hero_secondary_cta_url" TEXT,
    "hero_media_url" TEXT,
    "editorial_category_slug" TEXT,
    "editorial_subtitle" TEXT NOT NULL DEFAULT 'Independent Nigerian brands',
    "seller_cta_title" TEXT NOT NULL DEFAULT 'Bring your products to SellExplore',
    "seller_cta_subtitle" TEXT NOT NULL DEFAULT 'Launch a clean storefront in minutes, accept direct online payments, and get discovered by shoppers nationwide.',
    "seller_cta_primary_label" TEXT NOT NULL DEFAULT 'Start selling free',
    "seller_cta_primary_url" TEXT NOT NULL DEFAULT '/signup',
    "seller_cta_secondary_label" TEXT NOT NULL DEFAULT 'Sign in',
    "seller_cta_secondary_url" TEXT NOT NULL DEFAULT '/signin',
    "section_order" JSONB NOT NULL,
    "sections" JSONB NOT NULL,
    "max_hero_products" INTEGER NOT NULL DEFAULT 5,
    "max_featured_stores" INTEGER NOT NULL DEFAULT 8,
    "max_spotlight_products" INTEGER NOT NULL DEFAULT 8,
    "auto_backfill_stores" BOOLEAN NOT NULL DEFAULT true,
    "auto_backfill_products" BOOLEAN NOT NULL DEFAULT true,
    "hide_empty_sections" BOOLEAN NOT NULL DEFAULT false,
    "seo_title" TEXT NOT NULL DEFAULT 'Explore Marketplace | SellExplore',
    "seo_description" TEXT NOT NULL DEFAULT 'Discover independent Nigerian brands, curated stores, and trending products on SellExplore.',
    "seo_og_image_url" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "explore_config_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "explore_banners_is_active_placement_order_idx" ON "explore_banners"("is_active", "placement", "order");

-- CreateIndex
CREATE INDEX "explore_banners_starts_at_ends_at_idx" ON "explore_banners"("starts_at", "ends_at");

-- Seed default singleton config row matching current Explore copy
INSERT INTO "explore_config" (
    "id",
    "section_order",
    "sections",
    "updated_at"
) VALUES (
    'default',
    '["hero","top_banners","featured_stores","mid_banners","editorial_department","spotlight_products","categories_grid","seller_cta"]'::jsonb,
    '{"hero":{"enabled":true,"heading":"sellexplore","limit":5},"top_banners":{"enabled":true,"heading":"Announcements"},"featured_stores":{"enabled":true,"heading":"Featured stores","limit":8},"mid_banners":{"enabled":true,"heading":"Campaigns"},"editorial_department":{"enabled":true,"heading":"Editorial spotlight","subtitle":"Independent Nigerian brands"},"spotlight_products":{"enabled":true,"heading":"Popular right now","limit":8},"categories_grid":{"enabled":true,"heading":"Explore by category"},"seller_cta":{"enabled":true,"heading":"Bring your products to SellExplore"}}'::jsonb,
    CURRENT_TIMESTAMP
) ON CONFLICT ("id") DO NOTHING;
