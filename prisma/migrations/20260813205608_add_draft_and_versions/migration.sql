-- AlterTable
ALTER TABLE "StoreConfiguration" ADD COLUMN     "draftGlobalTheme" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "draftNavigation" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "StorePage" ADD COLUMN     "draftLayout" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "DesignVersion" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "storeConfigurationId" TEXT NOT NULL,
    "theme" JSONB NOT NULL,
    "navigation" JSONB NOT NULL DEFAULT '[]',
    "pages" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DesignVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DesignVersion_storeConfigurationId_createdAt_idx" ON "DesignVersion"("storeConfigurationId", "createdAt");

-- AddForeignKey
ALTER TABLE "DesignVersion" ADD CONSTRAINT "DesignVersion_storeConfigurationId_fkey" FOREIGN KEY ("storeConfigurationId") REFERENCES "StoreConfiguration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
