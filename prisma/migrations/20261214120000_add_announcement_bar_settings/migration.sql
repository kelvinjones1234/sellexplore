-- Dynamic top announcement bar settings on platform_settings
-- STRICTLY ADDITIVE and idempotent.

ALTER TABLE "platform_settings"
  ADD COLUMN IF NOT EXISTS "announcement_bar_enabled" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "platform_settings"
  ADD COLUMN IF NOT EXISTS "announcement_bar_interval_sec" INTEGER NOT NULL DEFAULT 5;

ALTER TABLE "platform_settings"
  ADD COLUMN IF NOT EXISTS "announcement_bar_items" JSONB NOT NULL DEFAULT '[{"id":"default-launch-store","text":"Launch your free store","subtext":"Live in 5 minutes","href":"/signup","isActive":true}]'::jsonb;
