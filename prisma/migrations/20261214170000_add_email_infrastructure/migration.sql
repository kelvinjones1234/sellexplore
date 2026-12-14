-- Riff Transactional Email Infrastructure — Chunk 1
-- STRICTLY ADDITIVE: zero DROP, zero column removals, zero type changes.

-- CreateEnum
CREATE TYPE "EmailCategory" AS ENUM ('AUTH', 'SECURITY', 'ADMIN_VENDOR', 'BILLING', 'MODERATION', 'SYSTEM');

-- CreateEnum
CREATE TYPE "EmailPriority" AS ENUM ('P0_CRITICAL', 'P1_HIGH', 'P2_NORMAL');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('SENT', 'FAILED', 'SKIPPED_QUOTA');

-- CreateEnum
CREATE TYPE "AuthActionTokenType" AS ENUM ('EMAIL_VERIFY', 'PASSWORD_RESET');

-- CreateTable
CREATE TABLE "email_logs" (
    "id" TEXT NOT NULL,
    "category" "EmailCategory" NOT NULL,
    "template_key" TEXT NOT NULL,
    "priority" "EmailPriority" NOT NULL,
    "recipient_email" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" "EmailStatus" NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'brevo',
    "provider_message_id" TEXT,
    "error_message" TEXT,
    "actor_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_action_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "AuthActionTokenType" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_action_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "email_logs_created_at_idx" ON "email_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "email_logs_category_created_at_idx" ON "email_logs"("category", "created_at" DESC);

-- CreateIndex
CREATE INDEX "email_logs_status_created_at_idx" ON "email_logs"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "email_logs_recipient_email_idx" ON "email_logs"("recipient_email");

-- CreateIndex
CREATE UNIQUE INDEX "auth_action_tokens_token_hash_key" ON "auth_action_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "auth_action_tokens_user_id_type_idx" ON "auth_action_tokens"("user_id", "type");

-- CreateIndex
CREATE INDEX "auth_action_tokens_expires_at_idx" ON "auth_action_tokens"("expires_at");

-- AddForeignKey
ALTER TABLE "auth_action_tokens" ADD CONSTRAINT "auth_action_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
