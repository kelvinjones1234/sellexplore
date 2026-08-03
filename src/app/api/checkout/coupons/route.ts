import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { storeSlug, code } = body;

    if (!storeSlug || !code) {
      return NextResponse.json(
        { message: "storeSlug and code are required." },
        { status: 400 },
      );
    }

    const store = await prisma.store.findUnique({
      where: { slug: storeSlug },
      select: { id: true },
    });

    if (!store) {
      return NextResponse.json(
        { message: "Store not found." },
        { status: 404 },
      );
    }

    const now = new Date();
    const coupon = await prisma.coupon.findUnique({
      where: { storeId_code: { storeId: store.id, code: code.toUpperCase() } },
    });

    if (!coupon) {
      return NextResponse.json(
        { message: "Coupon code is invalid." },
        { status: 404 },
      );
    }

    if (!coupon.is_active || now < coupon.valid_from || now > coupon.valid_until) {
      return NextResponse.json(
        { message: "This coupon has expired or is inactive." },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        coupon: {
          id: coupon.id,
          code: coupon.code,
          discount_amount: coupon.discount_amount?.toString() ?? null,
          discount_percentage: coupon.discount_percentage?.toString() ?? null,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("coupons", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}