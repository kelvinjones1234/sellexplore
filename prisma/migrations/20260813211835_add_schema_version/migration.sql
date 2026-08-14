-- AlterTable
ALTER TABLE "DesignVersion" ADD COLUMN     "schemaVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "StoreConfiguration" ADD COLUMN     "schemaVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "StorePage" ADD COLUMN     "schemaVersion" INTEGER NOT NULL DEFAULT 1;
