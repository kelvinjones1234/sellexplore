-- Add the optional seller-facing note to product options (used by the
-- option editor UI to let sellers annotate an option).

-- AlterTable
ALTER TABLE "product_options" ADD COLUMN     "note" TEXT;
