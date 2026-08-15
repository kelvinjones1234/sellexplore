-- Add missing query-path indexes used by the explore + option-template flows.

-- CreateIndex
CREATE INDEX "Store_nicheId_idx" ON "Store"("nicheId");

-- CreateIndex
CREATE INDEX "product_options_asTemplate_idx" ON "product_options"("asTemplate");
