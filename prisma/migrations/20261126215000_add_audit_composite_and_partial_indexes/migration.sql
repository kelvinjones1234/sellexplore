-- Non-destructive additive composite, foreign-key, and partial indexes
-- generated from the multi-tenant database audit.

-- Store discovery & admin curation
CREATE INDEX IF NOT EXISTS "Store_adminFeatured_maintenanceMode_createdAt_idx"
  ON "Store"("adminFeatured", "maintenanceMode", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "Store_nicheId_adminFeatured_createdAt_idx"
  ON "Store"("nicheId", "adminFeatured", "createdAt" DESC);

-- Template gallery & category lookup
CREATE INDEX IF NOT EXISTS "Template_categoryId_idx"
  ON "Template"("categoryId");

CREATE INDEX IF NOT EXISTS "Template_isActive_createdAt_idx"
  ON "Template"("isActive", "createdAt" DESC);

-- Product categories
CREATE INDEX IF NOT EXISTS "categories_storeId_createdAt_idx"
  ON "categories"("storeId", "createdAt" DESC);

-- Products
CREATE INDEX IF NOT EXISTS "products_storeId_createdAt_idx"
  ON "products"("storeId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "products_adminFeatured_availability_createdAt_idx"
  ON "products"("adminFeatured", "availability", "createdAt" DESC);

-- Product images
CREATE INDEX IF NOT EXISTS "images_productId_order_idx"
  ON "images"("productId", "order");

-- Coupons
CREATE INDEX IF NOT EXISTS "coupons_storeId_createdAt_idx"
  ON "coupons"("storeId", "createdAt" DESC);

-- Delivery areas
CREATE INDEX IF NOT EXISTS "delivery_areas_storeId_isActive_location_idx"
  ON "delivery_areas"("storeId", "isActive", "location");

-- Customers
CREATE INDEX IF NOT EXISTS "customers_storeId_createdAt_idx"
  ON "customers"("storeId", "createdAt" DESC);

-- Orders (tenant pagination, FK lookups, TTL abandonment sweep)
CREATE INDEX IF NOT EXISTS "orders_deliveryAreaId_idx"
  ON "orders"("deliveryAreaId");

CREATE INDEX IF NOT EXISTS "orders_couponId_idx"
  ON "orders"("couponId");

CREATE INDEX IF NOT EXISTS "orders_storeId_createdAt_idx"
  ON "orders"("storeId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "orders_storeId_status_createdAt_idx"
  ON "orders"("storeId", "status", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "orders_customerId_status_idx"
  ON "orders"("customerId", "status");

CREATE INDEX IF NOT EXISTS "orders_status_createdAt_idx"
  ON "orders"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "orders_abandon_sweep_partial_idx"
  ON "orders"("createdAt")
  WHERE "status" = 'pending'
    AND "paymentStatus" <> 'paid'
    AND "paymentMethod" <> 'cash_on_delivery';

-- Payments (mapped column names store_id, payment_status)
CREATE INDEX IF NOT EXISTS "payments_store_id_createdAt_idx"
  ON "payments"("store_id", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "payments_store_id_payment_status_createdAt_idx"
  ON "payments"("store_id", "payment_status", "createdAt" DESC);

-- Invoices
CREATE INDEX IF NOT EXISTS "invoices_storeId_status_createdAt_idx"
  ON "invoices"("storeId", "status", "createdAt" DESC);

-- Password reset token cleanup
CREATE INDEX IF NOT EXISTS "password_reset_tokens_usedAt_partial_idx"
  ON "password_reset_tokens"("usedAt")
  WHERE "usedAt" IS NOT NULL;
