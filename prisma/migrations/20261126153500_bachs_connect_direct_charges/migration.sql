-- Migration: Bachs Connect (Direct Charges) & Removal of Paystack / Internal Wallets

-- 1. Add Bachs Connect columns to Store
ALTER TABLE "Store"
  ADD COLUMN IF NOT EXISTS "bachs_account_id" TEXT,
  ADD COLUMN IF NOT EXISTS "bachs_onboarding_status" TEXT NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS "bachs_capabilities" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS "bachs_payouts_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "bachs_charges_enabled" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS "Store_bachs_account_id_key" ON "Store"("bachs_account_id");
CREATE INDEX IF NOT EXISTS "Store_bachs_onboarding_status_idx" ON "Store"("bachs_onboarding_status");

-- 2. Update orders table for Bachs Connect Direct Charges
ALTER TABLE "orders"
  ALTER COLUMN "paymentProvider" SET DEFAULT 'bachs',
  ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'NGN',
  ADD COLUMN IF NOT EXISTS "bachs_checkout_session_id" TEXT,
  ADD COLUMN IF NOT EXISTS "bachs_payment_id" TEXT,
  ADD COLUMN IF NOT EXISTS "paid_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "stock_deducted_at" TIMESTAMP(3);

-- Backfill stock_deducted_at for existing orders whose stock has not been restored
UPDATE "orders"
SET "stock_deducted_at" = "createdAt"
WHERE "stockRestoredAt" IS NULL AND "stock_deducted_at" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "orders_bachs_checkout_session_id_key" ON "orders"("bachs_checkout_session_id");
CREATE UNIQUE INDEX IF NOT EXISTS "orders_bachs_payment_id_key" ON "orders"("bachs_payment_id");

-- 3. Create payments table (replaces Paystack payment_transactions ledger)
CREATE TABLE IF NOT EXISTS "payments" (
  "id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "store_id" TEXT NOT NULL,
  "bachs_checkout_session_id" TEXT,
  "bachs_payment_id" TEXT,
  "payment_status" TEXT NOT NULL DEFAULT 'pending',
  "currency" TEXT NOT NULL DEFAULT 'NGN',
  "amount" DECIMAL(12,2) NOT NULL,
  "platform_fee_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "paid_at" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "payments_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "payments_order_id_key" ON "payments"("order_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payments_bachs_checkout_session_id_key" ON "payments"("bachs_checkout_session_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payments_bachs_payment_id_key" ON "payments"("bachs_payment_id");
CREATE INDEX IF NOT EXISTS "payments_store_id_idx" ON "payments"("store_id");
CREATE INDEX IF NOT EXISTS "payments_store_id_payment_status_idx" ON "payments"("store_id", "payment_status");

-- 4. Create payout_logs table (read-only audit log from Bachs payout webhooks)
CREATE TABLE IF NOT EXISTS "payout_logs" (
  "id" TEXT NOT NULL,
  "store_id" TEXT NOT NULL,
  "bachs_payout_id" TEXT NOT NULL,
  "bachs_account_id" TEXT NOT NULL,
  "destination_id" TEXT,
  "destination_label" TEXT,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'NGN',
  "status" TEXT NOT NULL,
  "reference" TEXT,
  "failure_reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "payout_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payout_logs_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "payout_logs_bachs_payout_id_key" ON "payout_logs"("bachs_payout_id");
CREATE INDEX IF NOT EXISTS "payout_logs_store_id_createdAt_idx" ON "payout_logs"("store_id", "createdAt");
CREATE INDEX IF NOT EXISTS "payout_logs_bachs_account_id_idx" ON "payout_logs"("bachs_account_id");

-- 5. Create webhook_events table for strict idempotency
CREATE TABLE IF NOT EXISTS "webhook_events" (
  "id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'bachs',
  "event_type" TEXT NOT NULL,
  "account_id" TEXT,
  "payload" JSONB,
  "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_event_id_key" ON "webhook_events"("event_id");
CREATE INDEX IF NOT EXISTS "webhook_events_event_type_idx" ON "webhook_events"("event_type");
CREATE INDEX IF NOT EXISTS "webhook_events_account_id_idx" ON "webhook_events"("account_id");

-- 6. Drop obsolete Paystack, internal wallet, and legacy KYC tables
DROP TABLE IF EXISTS "payment_transactions" CASCADE;
DROP TABLE IF EXISTS "payment_accounts" CASCADE;
DROP TABLE IF EXISTS "wallets" CASCADE;
DROP TABLE IF EXISTS "store_verifications" CASCADE;
