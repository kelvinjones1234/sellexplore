import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const storeSlug = req.nextUrl.searchParams.get("storeSlug");

    if (!storeSlug) {
      return NextResponse.json(
        { message: "storeSlug is required." },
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

    const areas = await prisma.deliveryArea.findMany({
      where: { storeId: store.id, isActive: true },
      orderBy: { createdAt: "asc" },
      select: { id: true, location: true, deliveryFee: true },
    });

    return NextResponse.json({ areas }, { status: 200 });
  } catch (error) {
    console.error("delivery-areas", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}