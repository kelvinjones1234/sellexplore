-- CreateEnum
CREATE TYPE "StoreAnalyticsEventType" AS ENUM ('PAGE_VIEW', 'PRODUCT_VIEW', 'CATEGORY_VIEW', 'ADD_TO_CART', 'WHATSAPP_CLICK', 'CHECKOUT_START', 'STORE_SEARCH');

-- CreateEnum
CREATE TYPE "AnalyticsDeviceType" AS ENUM ('MOBILE', 'DESKTOP', 'TABLET');

-- CreateTable
CREATE TABLE "store_analytics_events" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "visitor_hash" TEXT NOT NULL,
    "event_type" "StoreAnalyticsEventType" NOT NULL,
    "path" TEXT NOT NULL,
    "product_id" TEXT,
    "category_id" TEXT,
    "referrer_domain" TEXT,
    "traffic_source" TEXT NOT NULL,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "device_type" "AnalyticsDeviceType" NOT NULL DEFAULT 'MOBILE',
    "country" TEXT,
    "region" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_daily_metrics" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "unique_visitors" INTEGER NOT NULL DEFAULT 0,
    "page_views" INTEGER NOT NULL DEFAULT 0,
    "product_views" INTEGER NOT NULL DEFAULT 0,
    "cart_adds" INTEGER NOT NULL DEFAULT 0,
    "whatsapp_clicks" INTEGER NOT NULL DEFAULT 0,
    "checkout_starts" INTEGER NOT NULL DEFAULT 0,
    "source_breakdown" JSONB NOT NULL DEFAULT '{}',
    "device_breakdown" JSONB NOT NULL DEFAULT '{}',
    "landing_pages" JSONB NOT NULL DEFAULT '{}',
    "geo_breakdown" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_daily_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_product_daily_metrics" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "cart_adds" INTEGER NOT NULL DEFAULT 0,
    "whatsapp_clicks" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_product_daily_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_analytics_events_store_id_created_at_idx" ON "store_analytics_events"("store_id", "created_at");

-- CreateIndex
CREATE INDEX "store_analytics_events_store_id_event_type_created_at_idx" ON "store_analytics_events"("store_id", "event_type", "created_at");

-- CreateIndex
CREATE INDEX "store_analytics_events_store_id_session_id_created_at_idx" ON "store_analytics_events"("store_id", "session_id", "created_at");

-- CreateIndex
CREATE INDEX "store_analytics_events_store_id_visitor_hash_created_at_idx" ON "store_analytics_events"("store_id", "visitor_hash", "created_at");

-- CreateIndex
CREATE INDEX "store_analytics_events_created_at_idx" ON "store_analytics_events"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "store_daily_metrics_store_id_date_key" ON "store_daily_metrics"("store_id", "date");

-- CreateIndex
CREATE INDEX "store_product_daily_metrics_store_id_date_idx" ON "store_product_daily_metrics"("store_id", "date");

-- CreateIndex
CREATE INDEX "store_product_daily_metrics_product_id_date_idx" ON "store_product_daily_metrics"("product_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "store_product_daily_metrics_store_id_product_id_date_key" ON "store_product_daily_metrics"("store_id", "product_id", "date");

-- AddForeignKey
ALTER TABLE "store_analytics_events" ADD CONSTRAINT "store_analytics_events_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_daily_metrics" ADD CONSTRAINT "store_daily_metrics_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_product_daily_metrics" ADD CONSTRAINT "store_product_daily_metrics_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_product_daily_metrics" ADD CONSTRAINT "store_product_daily_metrics_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

