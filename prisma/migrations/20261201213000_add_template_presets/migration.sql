-- Add theme preset fields and base engine reference to Template
ALTER TABLE "Template"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "base_template_slug" TEXT NOT NULL DEFAULT 'default-template',
  ADD COLUMN IF NOT EXISTS "brand_defaults" JSONB,
  ADD COLUMN IF NOT EXISTS "default_sections" JSONB;

CREATE INDEX IF NOT EXISTS "Template_base_template_slug_idx" ON "Template"("base_template_slug");
