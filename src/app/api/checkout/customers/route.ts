import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { storeSlug, name, phone, email, address } = body;

    if (!storeSlug || !name || !phone || !address) {
      return NextResponse.json(
        { message: "storeSlug, name, phone and address are required." },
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

    const existing = await prisma.customer.findFirst({
      where: { storeId: store.id, phone },
    });

    const customer = existing
      ? await prisma.customer.update({
          where: { id: existing.id },
          data: { name, email: email || null, address },
        })
      : await prisma.customer.create({
          data: {
            storeId: store.id,
            name,
            phone,
            email: email || null,
            address,
          },
        });

    return NextResponse.json({ customer }, { status: 200 });
  } catch (error) {
    console.error("customers", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}