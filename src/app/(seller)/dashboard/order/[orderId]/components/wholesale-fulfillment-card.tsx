"use client";

import React from "react";
import {
  LayersIcon,
  MessageCircleIcon,
  StoreIcon,
} from "@/src/components/icons";
import type { OrderWholesaleFulfillmentGroup } from "@/src/app/(seller)/dashboard/order/order.types";
import { formatNgn } from "@/src/lib/wholesale/format";
import { buildWholesalerOrderWhatsAppUrl } from "@/src/lib/wholesale/validation";

interface WholesaleFulfillmentCardProps {
  groups: OrderWholesaleFulfillmentGroup[];
  resellerStoreName: string;
  orderReference: string;
  currency?: string;
}

export default function WholesaleFulfillmentCard({
  groups,
  resellerStoreName,
  orderReference,
  currency = "NGN",
}: WholesaleFulfillmentCardProps) {
  if (!groups || groups.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Fulfill via Wholesaler"
      className="bg-white border border-[#ebebeb] rounded-[20px] p-4 sm:p-5 space-y-4 min-w-0"
    >
      <div className="flex items-start justify-between gap-3 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <LayersIcon
              className="w-4 h-4 text-[#BC5633] shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-black truncate">
              Fulfill via Wholesaler
            </h2>
          </div>
          <p className="text-[12px] text-[#787574] leading-[1.4]">
            Order imported items straight from your supplier. Retail prices and profit are never shared.
          </p>
        </div>

        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#faf0ec] border border-[#e8c2b3] text-[11px] font-medium text-[#BC5633] tabular-nums shrink-0">
          {groups.length} {groups.length === 1 ? "supplier" : "suppliers"}
        </span>
      </div>

      <div className="space-y-3">
        {groups.map((group) => {
          const whatsappHref = buildWholesalerOrderWhatsAppUrl({
            wholesalerPhone: group.wholesalerPhone,
            wholesalerStoreName: group.wholesalerStoreName,
            resellerStoreName,
            orderReference,
            currency,
            items: group.items.map((item) => ({
              productTitle: item.sourceProductTitle,
              variant:
                item.variant && item.variant !== "default"
                  ? item.variant
                  : null,
              quantity: item.quantity,
              wholesaleUnitCost: item.wholesaleUnitCost,
            })),
          });

          const totalUnits = group.items.reduce(
            (sum, item) => sum + item.quantity,
            0,
          );
          const profitPositive = group.estimatedProfit >= 0;

          return (
            <div
              key={group.sourceStoreId}
              className="rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] p-3.5 space-y-3 min-w-0"
            >
              {/* Supplier Header */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-[10px] bg-white border border-[#ebebeb] flex items-center justify-center text-[#332f2d] shrink-0">
                    <StoreIcon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-black truncate">
                      {group.wholesalerStoreName}
                    </p>
                    <p className="text-[11px] text-[#787574] tabular-nums truncate">
                      @{group.wholesalerStoreSlug} · {totalUnits}{" "}
                      {totalUnits === 1 ? "unit" : "units"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Ordered Imported Items */}
              <div className="rounded-[12px] bg-white border border-[#ebebeb] divide-y divide-[#ebebeb]">
                {group.items.map((item) => (
                  <div
                    key={item.orderItemId}
                    className="p-2.5 flex items-start justify-between gap-2.5 min-w-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-[13px] font-medium text-black truncate">
                        <span className="tabular-nums font-semibold">
                          {item.quantity}x
                        </span>{" "}
                        {item.productName}
                      </p>
                      {item.variant && item.variant !== "default" && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#f2f4f5] border border-[#ebebeb] text-[11px] text-[#332f2d]">
                          {item.variant}
                        </span>
                      )}
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="text-[12.5px] font-semibold text-black tabular-nums">
                        {formatNgn(item.wholesaleLineTotal)}
                      </p>
                      <p className="text-[11px] text-[#787574] tabular-nums">
                        Retail {formatNgn(item.retailLineTotal)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Financial Breakdown */}
              <div className="grid grid-cols-3 gap-2 rounded-[12px] bg-white border border-[#ebebeb] p-2.5">
                <div className="min-w-0">
                  <p className="text-[10.5px] font-medium text-[#787574] truncate">
                    Wholesale Cost
                  </p>
                  <p className="text-[13px] font-semibold text-black tabular-nums mt-0.5 truncate">
                    {formatNgn(group.wholesaleSubtotal)}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[10.5px] font-medium text-[#787574] truncate">
                    Retail Subtotal
                  </p>
                  <p className="text-[13px] font-semibold text-black tabular-nums mt-0.5 truncate">
                    {formatNgn(group.retailSubtotal)}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[10.5px] font-medium text-[#787574] truncate">
                    Est. Profit
                  </p>
                  <p
                    className={`text-[13px] font-semibold tabular-nums mt-0.5 truncate ${
                      profitPositive ? "text-[#16794f]" : "text-[#c83232]"
                    }`}
                  >
                    {profitPositive ? "+" : ""}
                    {formatNgn(group.estimatedProfit)}
                  </p>
                </div>
              </div>

              {/* 1-Tap WhatsApp CTA */}
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 rounded-full bg-[#16794f] hover:bg-[#126341] text-white text-[13.5px] font-medium inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16794f]"
              >
                <MessageCircleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Send Order to Wholesaler on WhatsApp</span>
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
