-- CreateTable
CREATE TABLE "StoreConfiguration" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "globalTheme" JSONB NOT NULL DEFAULT '{}',
    "pageLayouts" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoreConfiguration_storeId_key" ON "StoreConfiguration"("storeId");

-- AddForeignKey
ALTER TABLE "StoreConfiguration" ADD CONSTRAINT "StoreConfiguration_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
