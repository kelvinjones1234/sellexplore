-- Forward-only brand rename migration: SellExplore -> Riff (riff.shop)

-- 1. Update PlatformSettings default and existing default rows
ALTER TABLE "platform_settings"
  ALTER COLUMN "platform_name" SET DEFAULT 'Riff';

UPDATE "platform_settings"
SET "platform_name" = 'Riff'
WHERE LOWER("platform_name") = 'sellexplore';

-- 2. Update ExploreConfig defaults and existing default rows
ALTER TABLE "explore_config"
  ALTER COLUMN "hero_headline" SET DEFAULT 'riff',
  ALTER COLUMN "seller_cta_title" SET DEFAULT 'Bring your products to Riff',
  ALTER COLUMN "seo_title" SET DEFAULT 'Explore Marketplace | Riff',
  ALTER COLUMN "seo_description" SET DEFAULT 'Discover independent Nigerian brands, curated stores, and trending products on Riff.';

UPDATE "explore_config"
SET "hero_headline" = 'riff'
WHERE LOWER("hero_headline") = 'sellexplore';

UPDATE "explore_config"
SET "seller_cta_title" = 'Bring your products to Riff'
WHERE "seller_cta_title" = 'Bring your products to SellExplore';

UPDATE "explore_config"
SET "seo_title" = 'Explore Marketplace | Riff'
WHERE "seo_title" = 'Explore Marketplace | SellExplore';

UPDATE "explore_config"
SET "seo_description" = 'Discover independent Nigerian brands, curated stores, and trending products on Riff.'
WHERE "seo_description" = 'Discover independent Nigerian brands, curated stores, and trending products on SellExplore.';

UPDATE "explore_config"
SET "sections" = jsonb_set("sections", '{hero,heading}', '"riff"'::jsonb)
WHERE LOWER("sections"->'hero'->>'heading') = 'sellexplore';

UPDATE "explore_config"
SET "sections" = jsonb_set("sections", '{seller_cta,heading}', '"Bring your products to Riff"'::jsonb)
WHERE "sections"->'seller_cta'->>'heading' = 'Bring your products to SellExplore';
