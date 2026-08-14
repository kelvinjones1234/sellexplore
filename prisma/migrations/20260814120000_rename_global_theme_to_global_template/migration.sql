-- Rename the store-wide customization columns to the "global template"
-- terminology (a store's saved colors/fonts are its template configuration,
-- not a separate "theme" concept). This aligns the DB with the template
-- registry naming (src/templates, Template model, templateId).

-- AlterTable
ALTER TABLE "StoreConfiguration" RENAME COLUMN "globalTheme" TO "globalTemplate";
ALTER TABLE "StoreConfiguration" RENAME COLUMN "draftGlobalTheme" TO "draftGlobalTemplate";

-- AlterTable
ALTER TABLE "DesignVersion" RENAME COLUMN "theme" TO "globalTemplate";