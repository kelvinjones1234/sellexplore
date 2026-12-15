-- DropForeignKey
ALTER TABLE "DesignVersion" DROP CONSTRAINT "DesignVersion_storeConfigurationId_fkey";

-- DropForeignKey
ALTER TABLE "StoreConfiguration" DROP CONSTRAINT "StoreConfiguration_storeId_fkey";

-- DropForeignKey
ALTER TABLE "StorePage" DROP CONSTRAINT "StorePage_storeConfigurationId_fkey";

-- AlterTable
ALTER TABLE "store_theme_pages" ALTER COLUMN "schema_version" SET DEFAULT 2;

-- AlterTable
ALTER TABLE "store_theme_versions" ALTER COLUMN "schema_version" SET DEFAULT 2;

-- AlterTable
ALTER TABLE "store_themes" ALTER COLUMN "engine_version" SET DEFAULT 2,
ALTER COLUMN "schema_version" SET DEFAULT 2;

-- DropTable
DROP TABLE "DesignVersion";

-- DropTable
DROP TABLE "StoreConfiguration";

-- DropTable
DROP TABLE "StorePage";
