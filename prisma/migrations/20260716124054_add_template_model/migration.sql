/*
  Warnings:

  - You are about to drop the column `pageLayouts` on the `StoreConfiguration` table. All the data in the column will be lost.
  - You are about to drop the column `pageLayout` on the `Template` table. All the data in the column will be lost.
  - You are about to drop the column `theme` on the `Template` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "StoreConfiguration" DROP COLUMN "pageLayouts";

-- AlterTable
ALTER TABLE "Template" DROP COLUMN "pageLayout",
DROP COLUMN "theme",
ADD COLUMN     "globalTheme" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "StorePage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "layout" JSONB NOT NULL,
    "storeId" TEXT NOT NULL,

    CONSTRAINT "StorePage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplatePage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "layout" JSONB NOT NULL,
    "templateId" TEXT NOT NULL,

    CONSTRAINT "TemplatePage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StorePage_storeId_route_key" ON "StorePage"("storeId", "route");

-- CreateIndex
CREATE UNIQUE INDEX "TemplatePage_templateId_route_key" ON "TemplatePage"("templateId", "route");

-- AddForeignKey
ALTER TABLE "StorePage" ADD CONSTRAINT "StorePage_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplatePage" ADD CONSTRAINT "TemplatePage_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE CASCADE ON UPDATE CASCADE;
