-- Strictly additive migration for Hybrid Payment Engine:
--   - Bachs SaaS Subscriptions (store_subscriptions)
--   - Paystack Vendor Subaccounts (store_paystack_subaccounts)
--   - Paystack Order Payment Attempts (order_payment_attempts)
--   - Unified Payment Webhook Idempotency Log (payment_webhook_events)
-- Never emits DROP statements.

-- CreateEnum: PaymentWebhookProvider
DO $$
BEGIN
  CREATE TYPE "PaymentWebhookProvider" AS ENUM ('BACHS', 'PAYSTACK');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum: PaymentWebhookStatus
DO $$
BEGIN
  CREATE TYPE "PaymentWebhookStatus" AS ENUM ('PROCESSING', 'PROCESSED', 'IGNORED', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum: StoreSubscriptionStatus
DO $$
BEGIN
  CREATE TYPE "StoreSubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'UNPAID', 'CANCELED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum: OrderPaymentAttemptStatus
DO $$
BEGIN
  CREATE TYPE "OrderPaymentAttemptStatus" AS ENUM (
    'PENDING',
    'SUCCEEDED',
    'FAILED',
    'ABANDONED',
    'REFUND_PENDING',
    'REFUNDED',
    'DISPUTED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: payment_webhook_events
CREATE TABLE IF NOT EXISTS "payment_webhook_events" (
  "id" TEXT NOT NULL,
  "provider" "PaymentWebhookProvider" NOT NULL,
  "dedupe_key" TEXT NOT NULL,
  "event_type" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" "PaymentWebhookStatus" NOT NULL DEFAULT 'PROCESSING',
  "error_message" TEXT,
  "processed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable: store_subscriptions
CREATE TABLE IF NOT EXISTS "store_subscriptions" (
  "id" TEXT NOT NULL,
  "store_id" TEXT NOT NULL,
  "bachs_customer_id" TEXT,
  "bachs_subscription_id" TEXT,
  "bachs_product_id" TEXT,
  "plan_tier" "StorePlan" NOT NULL DEFAULT 'FREE',
  "status" "StoreSubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
  "current_period_start" TIMESTAMP(3),
  "current_period_end" TIMESTAMP(3),
  "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
  "last_invoice_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "store_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: store_paystack_subaccounts
CREATE TABLE IF NOT EXISTS "store_paystack_subaccounts" (
  "id" TEXT NOT NULL,
  "store_id" TEXT NOT NULL,
  "subaccount_code" TEXT NOT NULL,
  "business_name" TEXT NOT NULL,
  "bank_code" TEXT NOT NULL,
  "bank_name" TEXT NOT NULL,
  "account_number" TEXT NOT NULL,
  "account_name" TEXT NOT NULL,
  "percentage_charge" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "is_verified" BOOLEAN NOT NULL DEFAULT false,
  "last_synced_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "store_paystack_subaccounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable: order_payment_attempts
CREATE TABLE IF NOT EXISTS "order_payment_attempts" (
  "id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "store_id" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'PAYSTACK',
  "reference" TEXT NOT NULL,
  "access_code" TEXT,
  "authorization_url" TEXT,
  "subaccount_code" TEXT,
  "gross_amount" DECIMAL(12,2) NOT NULL,
  "platform_fee_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "gateway_fee_amount" DECIMAL(12,2),
  "vendor_net_amount" DECIMAL(12,2),
  "fee_bearer" TEXT NOT NULL DEFAULT 'subaccount',
  "currency" TEXT NOT NULL DEFAULT 'NGN',
  "status" "OrderPaymentAttemptStatus" NOT NULL DEFAULT 'PENDING',
  "paystack_transaction_id" TEXT,
  "channel" TEXT,
  "paid_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "order_payment_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: payment_webhook_events
CREATE UNIQUE INDEX IF NOT EXISTS "payment_webhook_events_dedupe_key_key"
  ON "payment_webhook_events"("dedupe_key");

CREATE INDEX IF NOT EXISTS "payment_webhook_events_provider_event_type_idx"
  ON "payment_webhook_events"("provider", "event_type");

CREATE INDEX IF NOT EXISTS "payment_webhook_events_status_created_at_idx"
  ON "payment_webhook_events"("status", "created_at" DESC);

-- CreateIndex: store_subscriptions
CREATE UNIQUE INDEX IF NOT EXISTS "store_subscriptions_store_id_key"
  ON "store_subscriptions"("store_id");

CREATE UNIQUE INDEX IF NOT EXISTS "store_subscriptions_bachs_subscription_id_key"
  ON "store_subscriptions"("bachs_subscription_id");

CREATE INDEX IF NOT EXISTS "store_subscriptions_bachs_customer_id_idx"
  ON "store_subscriptions"("bachs_customer_id");

CREATE INDEX IF NOT EXISTS "store_subscriptions_status_idx"
  ON "store_subscriptions"("status");

CREATE INDEX IF NOT EXISTS "store_subscriptions_current_period_end_idx"
  ON "store_subscriptions"("current_period_end");

-- CreateIndex: store_paystack_subaccounts
CREATE UNIQUE INDEX IF NOT EXISTS "store_paystack_subaccounts_store_id_key"
  ON "store_paystack_subaccounts"("store_id");

CREATE UNIQUE INDEX IF NOT EXISTS "store_paystack_subaccounts_subaccount_code_key"
  ON "store_paystack_subaccounts"("subaccount_code");

CREATE INDEX IF NOT EXISTS "store_paystack_subaccounts_is_active_is_verified_idx"
  ON "store_paystack_subaccounts"("is_active", "is_verified");

-- CreateIndex: order_payment_attempts
CREATE UNIQUE INDEX IF NOT EXISTS "order_payment_attempts_reference_key"
  ON "order_payment_attempts"("reference");

CREATE INDEX IF NOT EXISTS "order_payment_attempts_order_id_created_at_idx"
  ON "order_payment_attempts"("order_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "order_payment_attempts_store_id_status_created_at_idx"
  ON "order_payment_attempts"("store_id", "status", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "order_payment_attempts_subaccount_code_idx"
  ON "order_payment_attempts"("subaccount_code");

CREATE INDEX IF NOT EXISTS "order_payment_attempts_paystack_transaction_id_idx"
  ON "order_payment_attempts"("paystack_transaction_id");

-- AddForeignKey: store_subscriptions.store_id -> Store.id (CASCADE)
DO $$
BEGIN
  ALTER TABLE "store_subscriptions"
    ADD CONSTRAINT "store_subscriptions_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "Store"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey: store_paystack_subaccounts.store_id -> Store.id (CASCADE)
DO $$
BEGIN
  ALTER TABLE "store_paystack_subaccounts"
    ADD CONSTRAINT "store_paystack_subaccounts_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "Store"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey: order_payment_attempts.order_id -> orders.id (CASCADE)
DO $$
BEGIN
  ALTER TABLE "order_payment_attempts"
    ADD CONSTRAINT "order_payment_attempts_order_id_fkey"
    FOREIGN KEY ("order_id") REFERENCES "orders"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey: order_payment_attempts.store_id -> Store.id (CASCADE)
DO $$
BEGIN
  ALTER TABLE "order_payment_attempts"
    ADD CONSTRAINT "order_payment_attempts_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "Store"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
