import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";

interface OrderItemInput {
  id: string;
  option?: string;
  quantity: number;
  price: number;
  discountPrice?: number | null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      storeSlug,
      items,
      customerId,
      deliveryAreaId,
      couponId,
      recipientType,
      orderNotes,
      reference,
    } = body as {
      storeSlug: string;
      items: OrderItemInput[];
      customerId: string;
      deliveryAreaId?: string;
      couponId?: string;
      recipientType?: string;
      orderNotes?: string;
      reference?: string;
    };

    if (!storeSlug || !items?.length || !customerId) {
      return NextResponse.json(
        { message: "storeSlug, items and customerId are required." },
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

    const productIds = items.map((i) => i.id);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, price: true, discountPrice: true, quantity: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = 0;
    const orderItems = items.map((item) => {
      const product = productMap.get(item.id);
      if (!product) throw new Error(`Product ${item.id} not found`);
      if (product.quantity < item.quantity)
        throw new Error(`Insufficient stock for ${item.id}`);

      const price = product.discountPrice
        ? Number(product.discountPrice)
        : Number(product.price);
      const lineTotal = price * item.quantity;
      subtotal += lineTotal;

      return {
        productId: product.id,
        option: item.option || null,
        quantity: item.quantity,
        price: product.price,
        discountPrice: product.discountPrice,
      };
    });

    let discount = 0;
    if (couponId) {
      const coupon = await prisma.coupon.findUnique({
        where: { id: couponId },
      });
      if (coupon) {
        if (coupon.discount_amount) {
          discount = Number(coupon.discount_amount);
        } else if (coupon.discount_percentage) {
          discount = (subtotal * Number(coupon.discount_percentage)) / 100;
        }
      }
    }

    const deliveryFee = deliveryAreaId
      ? await prisma.deliveryArea
          .findUnique({ where: { id: deliveryAreaId } })
          .then((area) => Number(area?.deliveryFee ?? 0))
      : 0;

    const total = Math.max(0, subtotal - discount) + deliveryFee;

    const order = await prisma.order.create({
      data: {
        reference: reference || null,
        status: "pending",
        recipientType: recipientType || "home",
        orderNotes: orderNotes || null,
        subtotal: subtotal.toFixed(2),
        discount: discount.toFixed(2),
        deliveryFee: deliveryFee.toFixed(2),
        total: total.toFixed(2),
        storeId: store.id,
        customerId,
        deliveryAreaId: deliveryAreaId || null,
        couponId: couponId || null,
        items: { create: orderItems },
      },
      include: { items: true },
    });

    for (const item of orderItems) {
      await prisma.product.update({
        where: { id: item.productId },
        data: { quantity: { decrement: item.quantity } },
      });
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    console.error("orders", error);
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500 },
    );
  }
}