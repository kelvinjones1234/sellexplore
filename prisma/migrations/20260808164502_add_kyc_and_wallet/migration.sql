-- AlterTable
ALTER TABLE "payment_transactions" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'order',
ADD COLUMN     "recipient" TEXT;

-- CreateTable
CREATE TABLE "store_verifications" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "bvn" TEXT,
    "nin" TEXT,
    "state" TEXT,
    "lga" TEXT,
    "city" TEXT,
    "street" TEXT,
    "bvnVerified" BOOLEAN NOT NULL DEFAULT false,
    "ninVerified" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "provider" TEXT NOT NULL DEFAULT 'demo',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallets" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "activated" BOOLEAN NOT NULL DEFAULT false,
    "disabled" BOOLEAN NOT NULL DEFAULT false,
    "bankName" TEXT,
    "bankCode" TEXT,
    "accountNumber" TEXT,
    "accountName" TEXT,
    "recipientCode" TEXT,
    "pinHash" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "store_verifications_storeId_key" ON "store_verifications"("storeId");

-- CreateIndex
CREATE INDEX "store_verifications_storeId_idx" ON "store_verifications"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "wallets_storeId_key" ON "wallets"("storeId");

-- CreateIndex
CREATE INDEX "wallets_storeId_idx" ON "wallets"("storeId");

-- AddForeignKey
ALTER TABLE "store_verifications" ADD CONSTRAINT "store_verifications_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
