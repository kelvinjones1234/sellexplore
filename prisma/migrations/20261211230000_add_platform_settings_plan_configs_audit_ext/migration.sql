-- /admin/settings — Chunk 1
-- STRICTLY ADDITIVE: no DROP, no column removals, no type changes.
-- Every statement is idempotent so re-running is safe.

-- AlterTable: extend existing append-only admin audit log (all nullable)
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "actor_email" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "section" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "reason" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "before_state" JSONB;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "after_state" JSONB;

-- CreateTable: platform settings singleton
CREATE TABLE IF NOT EXISTS "platform_settings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "platform_name" TEXT NOT NULL DEFAULT 'SellExplore',
    "support_email" TEXT,
    "support_whatsapp" TEXT,
    "terms_url" TEXT,
    "privacy_url" TEXT,
    "maintenance_mode" BOOLEAN NOT NULL DEFAULT false,
    "maintenance_message" TEXT,
    "allow_new_signups" BOOLEAN NOT NULL DEFAULT true,
    "enable_paystack_checkout" BOOLEAN NOT NULL DEFAULT true,
    "enable_whatsapp_checkout" BOOLEAN NOT NULL DEFAULT true,
    "enable_wholesale_cloning" BOOLEAN NOT NULL DEFAULT true,
    "platform_fee_bps" INTEGER NOT NULL DEFAULT 0,
    "platform_fee_cap_kobo" INTEGER NOT NULL DEFAULT 0,
    "min_payout_kobo" INTEGER NOT NULL DEFAULT 0,
    "hide_empty_stores" BOOLEAN NOT NULL DEFAULT false,
    "min_products_for_explore" INTEGER NOT NULL DEFAULT 1,
    "inactive_store_hide_days" INTEGER NOT NULL DEFAULT 0,
    "max_wholesale_markup_pct" INTEGER NOT NULL DEFAULT 1000,
    "auto_flag_report_threshold" INTEGER NOT NULL DEFAULT 5,
    "report_notification_email" TEXT,
    "reserved_slugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "banned_keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by_id" TEXT,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable: per-tier plan configuration (reuses existing "StorePlan" enum)
CREATE TABLE IF NOT EXISTS "plan_configs" (
    "tier" "StorePlan" NOT NULL,
    "display_name" TEXT NOT NULL,
    "monthly_price_kobo" INTEGER NOT NULL DEFAULT 0,
    "quarterly_price_kobo" INTEGER NOT NULL DEFAULT 0,
    "max_products" INTEGER,
    "max_wholesale_clones" INTEGER,
    "allow_custom_domain" BOOLEAN NOT NULL DEFAULT false,
    "allow_analytics" BOOLEAN NOT NULL DEFAULT false,
    "grace_period_days" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_configs_pkey" PRIMARY KEY ("tier")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "admin_audit_logs_section_created_at_idx" ON "admin_audit_logs"("section", "created_at" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "admin_audit_logs_actor_id_created_at_idx" ON "admin_audit_logs"("actor_id", "created_at" DESC);

-- Bootstrap rows (never overwrite existing values).
-- Must stay in sync with src/lib/platform-settings-shared.ts defaults.
INSERT INTO "platform_settings" ("id", "updated_at")
VALUES ('global', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "plan_configs" (
    "tier", "display_name", "monthly_price_kobo", "quarterly_price_kobo",
    "max_products", "max_wholesale_clones", "allow_custom_domain",
    "allow_analytics", "grace_period_days", "is_active", "updated_at"
) VALUES
    ('FREE', 'Free', 0, 0, NULL, NULL, false, false, 0, true, CURRENT_TIMESTAMP),
    ('GROW', 'Grow', 200000, 600000, NULL, NULL, false, true, 3, true, CURRENT_TIMESTAMP),
    ('PRO',  'Pro',  400000, 1200000, NULL, NULL, true, true, 3, true, CURRENT_TIMESTAMP)
ON CONFLICT ("tier") DO NOTHING;
