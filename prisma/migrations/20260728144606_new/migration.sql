/*
  Warnings:

  - You are about to drop the column `category` on the `Template` table. All the data in the column will be lost.
  - You are about to drop the column `globalTheme` on the `Template` table. All the data in the column will be lost.
  - You are about to drop the `TemplatePage` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[codeKey]` on the table `Template` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `categoryId` to the `Template` table without a default value. This is not possible if the table is not empty.
  - Added the required column `codeKey` to the `Template` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "TemplatePage" DROP CONSTRAINT "TemplatePage_templateId_fkey";

-- DropIndex
DROP INDEX "Template_category_idx";

-- AlterTable
ALTER TABLE "Template" DROP COLUMN "category",
DROP COLUMN "globalTheme",
ADD COLUMN     "categoryId" TEXT NOT NULL,
ADD COLUMN     "codeKey" TEXT NOT NULL;

-- DropTable
DROP TABLE "TemplatePage";

-- CreateTable
CREATE TABLE "TemplateCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TemplateCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TemplateCategory_name_key" ON "TemplateCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "TemplateCategory_slug_key" ON "TemplateCategory"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Template_codeKey_key" ON "Template"("codeKey");

-- CreateIndex
CREATE INDEX "Template_categoryId_idx" ON "Template"("categoryId");

-- AddForeignKey
ALTER TABLE "Template" ADD CONSTRAINT "Template_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TemplateCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
