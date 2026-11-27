-- AlterTable
ALTER TABLE "Store"
  ADD COLUMN "suspended_at" TIMESTAMP(3),
  ADD COLUMN "suspended_reason" TEXT,
  ADD COLUMN "suspended_by_id" TEXT,
  ADD COLUMN "is_verified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "verified_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Store_suspended_at_idx" ON "Store"("suspended_at");

-- CreateIndex
CREATE INDEX "Store_is_verified_idx" ON "Store"("is_verified");

-- CreateIndex
CREATE INDEX "Store_suspended_by_id_idx" ON "Store"("suspended_by_id");

-- AddForeignKey
ALTER TABLE "Store"
  ADD CONSTRAINT "Store_suspended_by_id_fkey"
  FOREIGN KEY ("suspended_by_id") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
