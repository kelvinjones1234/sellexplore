/*
  Warnings:

  - You are about to drop the column `name` on the `product_options` table. All the data in the column will be lost.
  - You are about to drop the column `values` on the `product_options` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "product_options" DROP COLUMN "name",
DROP COLUMN "values",
ADD COLUMN     "asTemplate" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "options" TEXT[],
ADD COLUMN     "templateName" TEXT;
