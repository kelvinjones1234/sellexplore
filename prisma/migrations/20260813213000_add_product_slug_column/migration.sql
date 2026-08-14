-- Add nullable product slug column (backfilled in a follow-up step, then made
-- NOT NULL + unique). Kept nullable here because Prisma migrations cannot run
-- arbitrary per-row generation.
ALTER TABLE "products" ADD COLUMN "slug" TEXT;