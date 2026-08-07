-- Add nullable slug first so existing rows can be backfilled.
ALTER TABLE "Template" ADD COLUMN "slug" TEXT;

-- Backfill from a normalized version of the template name
-- ("Default Template" -> "default-template").
UPDATE "Template"
SET "slug" = lower(regexp_replace(trim("name"), '\s+', '-', 'g'));

-- Slug is required from here on.
ALTER TABLE "Template" ALTER COLUMN "slug" SET NOT NULL;

-- Unique index on slug.
CREATE UNIQUE INDEX "Template_slug_key" ON "Template"("slug");
