-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "adminFeatured" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "adminFeatured" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "explore_banners" (
    "id" TEXT NOT NULL,
    "media_type" TEXT NOT NULL DEFAULT 'image',
    "file_url" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "subcaption" TEXT,
    "link" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "caption_color" TEXT DEFAULT '#ffffff',
    "subcaption_color" TEXT DEFAULT '#e5e5e5',
    "button_color" TEXT DEFAULT '#ffffff',
    "text_color" TEXT DEFAULT '#111111',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "explore_banners_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "explore_banners_is_active_order_idx" ON "explore_banners"("is_active", "order");
