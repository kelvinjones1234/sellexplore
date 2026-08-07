-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "about" TEXT,
ADD COLUMN     "address" TEXT,
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "socialLinks" JSONB NOT NULL DEFAULT '{}';
