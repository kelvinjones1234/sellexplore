/*
  Warnings:

  - You are about to drop the column `storeId` on the `StorePage` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[storeConfigurationId,route]` on the table `StorePage` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `storeConfigurationId` to the `StorePage` table without a default value. This is not possible if the table is not empty.

*/

DELETE FROM "StorePage";
-- DropForeignKey
ALTER TABLE "StorePage" DROP CONSTRAINT "StorePage_storeId_fkey";

-- DropIndex
DROP INDEX "StorePage_storeId_route_key";

-- AlterTable
ALTER TABLE "StorePage" DROP COLUMN "storeId",
ADD COLUMN     "storeConfigurationId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "StorePage_storeConfigurationId_route_key" ON "StorePage"("storeConfigurationId", "route");

-- AddForeignKey
ALTER TABLE "StorePage" ADD CONSTRAINT "StorePage_storeConfigurationId_fkey" FOREIGN KEY ("storeConfigurationId") REFERENCES "StoreConfiguration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
