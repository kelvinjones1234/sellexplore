-- Order.paymentMethod distinguishes online (Paystack) checkout from
-- cash-on-delivery. POD orders skip the gateway and are marked paid on delivery.
ALTER TABLE "orders" ADD COLUMN "paymentMethod" TEXT NOT NULL DEFAULT 'online';

-- Order.stockRestoredAt: first time reserved stock is released back to the
-- catalog (cancel / abandon / payment failure / refund). Guards against
-- double-restoring stock under concurrent reconciliation.
ALTER TABLE "orders" ADD COLUMN "stockRestoredAt" TIMESTAMP(3);

-- Coupon redemption cap. usageCount increments inside the order transaction
-- and decrements when the consuming order is cancelled/abandoned/refunded.
ALTER TABLE "coupons" ADD COLUMN "usageLimit" INTEGER;
ALTER TABLE "coupons" ADD COLUMN "usageCount" INTEGER NOT NULL DEFAULT 0;