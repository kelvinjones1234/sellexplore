import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;

export async function POST(req: NextRequest) {
  try {
    const { reference } = await req.json();

    if (!reference) {
      return NextResponse.json(
        { message: "reference is required." },
        { status: 400 },
      );
    }

    const order = await prisma.order.findUnique({
      where: { reference },
      select: { id: true, paymentStatus: true, status: true },
    });

    if (!order) {
      return NextResponse.json(
        { message: "Order not found." },
        { status: 404 },
      );
    }

    if (order.paymentStatus === "paid") {
      return NextResponse.json(
        { message: "Payment already verified.", order },
        { status: 200 },
      );
    }

    if (!PAYSTACK_SECRET) {
      return NextResponse.json(
        { message: "PAYSTACK_SECRET_KEY is not configured." },
        { status: 500 },
      );
    }

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${reference}`,
      { headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` } },
    );

    if (!response.ok) {
      return NextResponse.json(
        { message: "Payment verification failed." },
        { status: 502 },
      );
    }

    const data = await response.json();
    const success = data?.status === true && data?.data?.status === "success";

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: success ? "paid" : "failed",
        status: success ? "processing" : "pending",
      },
      select: {
        id: true,
        reference: true,
        status: true,
        paymentStatus: true,
      },
    });

    return NextResponse.json({ order: updated, success }, { status: 200 });
  } catch (error) {
    console.error("verify", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}