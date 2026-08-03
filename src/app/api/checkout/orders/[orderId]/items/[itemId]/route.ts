import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string; itemId: string }> },
) {
  try {
    const { orderId, itemId } = await params;
    const { quantity } = await req.json();

    if (!quantity || quantity < 1) {
      return NextResponse.json(
        { message: "quantity must be a positive integer." },
        { status: 400 },
      );
    }

    const orderItem = await prisma.orderItem.findUnique({
      where: { id: itemId },
      include: { order: { include: { items: true } } },
    });

    if (!orderItem || orderItem.orderId !== orderId) {
      return NextResponse.json(
        { message: "Order item not found." },
        { status: 404 },
      );
    }

    const delta = quantity - orderItem.quantity;
    const product = await prisma.product.findUnique({
      where: { id: orderItem.productId },
      select: { quantity: true },
    });
    if (!product || product.quantity < delta) {
      return NextResponse.json(
        { message: "Insufficient stock." },
        { status: 400 },
      );
    }

    await prisma.product.update({
      where: { id: orderItem.productId },
      data: { quantity: { decrement: delta } },
    });

    await prisma.orderItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    const order = await recomputeOrder(orderId);
    return NextResponse.json({ order }, { status: 200 });
  } catch (error) {
    console.error("order item", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}

async function recomputeOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          product: { select: { price: true, discountPrice: true } },
        },
      },
      coupon: true,
    },
  });

  if (!order) throw new Error("Order not found");

  let subtotal = 0;
  for (const item of order.items) {
    const price = item.product.discountPrice
      ? Number(item.product.discountPrice)
      : Number(item.product.price);
    subtotal += price * item.quantity;
  }

  let discount = 0;
  if (order.coupon) {
    if (order.coupon.discount_amount) {
      discount = Number(order.coupon.discount_amount);
    } else if (order.coupon.discount_percentage) {
      discount = (subtotal * Number(order.coupon.discount_percentage)) / 100;
    }
  }

  const total = Math.max(0, subtotal - discount) + Number(order.deliveryFee);

  return prisma.order.update({
    where: { id: orderId },
    data: {
      subtotal: subtotal.toFixed(2),
      discount: discount.toFixed(2),
      total: total.toFixed(2),
    },
    include: { items: true },
  });
}