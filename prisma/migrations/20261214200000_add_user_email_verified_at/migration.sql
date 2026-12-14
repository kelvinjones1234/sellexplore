-- Signup Email Verification — Chunk 1
-- STRICTLY ADDITIVE: zero DROP, zero column removals, zero type changes.

-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "email_verified_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "auth_action_tokens" ADD COLUMN IF NOT EXISTS "email" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "auth_action_tokens_email_type_created_at_idx" ON "auth_action_tokens"("email", "type", "created_at" DESC);

-- Backfill email_verified_at for already-verified users (consumed EMAIL_VERIFY token or StoreSetupProgress.email_verified = true)
UPDATE "User" u
SET "email_verified_at" = COALESCE(
  (
    SELECT MAX(t."consumed_at")
    FROM "auth_action_tokens" t
    WHERE t."user_id" = u."id"
      AND t."type" = 'EMAIL_VERIFY'
      AND t."consumed_at" IS NOT NULL
  ),
  (
    SELECT ssp."updatedAt"
    FROM "Store" s
    JOIN "store_setup_progress" ssp ON ssp."storeId" = s."id"
    WHERE s."ownerId" = u."id"
      AND ssp."email_verified" = true
    LIMIT 1
  )
)
WHERE u."email_verified_at" IS NULL
  AND (
    EXISTS (
      SELECT 1 FROM "auth_action_tokens" t
      WHERE t."user_id" = u."id"
        AND t."type" = 'EMAIL_VERIFY'
        AND t."consumed_at" IS NOT NULL
    )
    OR EXISTS (
      SELECT 1 FROM "Store" s
      JOIN "store_setup_progress" ssp ON ssp."storeId" = s."id"
      WHERE s."ownerId" = u."id"
        AND ssp."email_verified" = true
    )
  );
