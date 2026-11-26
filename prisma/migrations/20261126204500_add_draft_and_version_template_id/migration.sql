-- AlterTable
ALTER TABLE "StoreConfiguration" ADD COLUMN "draftTemplateId" TEXT;

-- AlterTable
ALTER TABLE "DesignVersion" ADD COLUMN "templateId" TEXT;
