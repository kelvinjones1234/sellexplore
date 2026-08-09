-- CreateTable
CREATE TABLE "store_setup_progress" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "community_joined" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_setup_progress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "store_setup_progress_storeId_key" ON "store_setup_progress"("storeId");

-- CreateIndex
CREATE INDEX "store_setup_progress_storeId_idx" ON "store_setup_progress"("storeId");

-- AddForeignKey
ALTER TABLE "store_setup_progress" ADD CONSTRAINT "store_setup_progress_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
