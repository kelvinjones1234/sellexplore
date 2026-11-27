-- CreateEnum
CREATE TYPE "StorePlan" AS ENUM ('FREE', 'GROW', 'PRO');

-- CreateEnum
CREATE TYPE "StorePlanStatus" AS ENUM ('ACTIVE', 'PAST_DUE', 'CANCELED', 'MANUAL_OVERRIDE');

-- CreateEnum
CREATE TYPE "AdPoolStatus" AS ENUM ('DRAFT', 'OPEN', 'RUNNING', 'COMPLETED', 'PAUSED');

-- CreateEnum
CREATE TYPE "AdPoolParticipantStatus" AS ENUM ('ACTIVE', 'REMOVED');

-- AlterTable
ALTER TABLE "Store"
ADD COLUMN "plan" "StorePlan" NOT NULL DEFAULT 'FREE',
ADD COLUMN "plan_status" "StorePlanStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "plan_expires_at" TIMESTAMP(3),
ADD COLUMN "plan_updated_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ad_pools" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "niche_id" TEXT NOT NULL,
    "status" "AdPoolStatus" NOT NULL DEFAULT 'DRAFT',
    "target_budget" DECIMAL(12,2) NOT NULL,
    "collected_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "target_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ad_pools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_pool_participants" (
    "id" TEXT NOT NULL,
    "ad_pool_id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "contribution_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "AdPoolParticipantStatus" NOT NULL DEFAULT 'ACTIVE',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_pool_participants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Store_plan_idx" ON "Store"("plan");

-- CreateIndex
CREATE INDEX "Store_plan_status_idx" ON "Store"("plan_status");

-- CreateIndex
CREATE INDEX "Store_plan_expires_at_idx" ON "Store"("plan_expires_at");

-- CreateIndex
CREATE INDEX "ad_pools_niche_id_idx" ON "ad_pools"("niche_id");

-- CreateIndex
CREATE INDEX "ad_pools_status_idx" ON "ad_pools"("status");

-- CreateIndex
CREATE INDEX "ad_pool_participants_ad_pool_id_idx" ON "ad_pool_participants"("ad_pool_id");

-- CreateIndex
CREATE INDEX "ad_pool_participants_store_id_idx" ON "ad_pool_participants"("store_id");

-- CreateIndex
CREATE UNIQUE INDEX "ad_pool_participants_ad_pool_id_store_id_key" ON "ad_pool_participants"("ad_pool_id", "store_id");

-- AddForeignKey
ALTER TABLE "ad_pools" ADD CONSTRAINT "ad_pools_niche_id_fkey" FOREIGN KEY ("niche_id") REFERENCES "Niche"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_pool_participants" ADD CONSTRAINT "ad_pool_participants_ad_pool_id_fkey" FOREIGN KEY ("ad_pool_id") REFERENCES "ad_pools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_pool_participants" ADD CONSTRAINT "ad_pool_participants_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
