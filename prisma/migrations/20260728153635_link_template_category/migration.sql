/*
  Warnings:

  - You are about to drop the column `codeKey` on the `Template` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "Template" DROP CONSTRAINT "Template_categoryId_fkey";

-- DropIndex
DROP INDEX "Template_categoryId_idx";

-- DropIndex
DROP INDEX "Template_codeKey_key";

-- DropIndex
DROP INDEX "Template_isActive_idx";

-- AlterTable
ALTER TABLE "Template" DROP COLUMN "codeKey",
ADD COLUMN     "isNew" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPro" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "thumbnail" DROP NOT NULL,
ALTER COLUMN "categoryId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Template" ADD CONSTRAINT "Template_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TemplateCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
