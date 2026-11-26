// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { RATE_LIMITS } from "@/src/lib/auth/config";
import { hashPassword } from "@/src/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import {
  isValidEmail,
  normalizeEmail,
  validateFullName,
  validatePassword,
} from "@/src/lib/auth/validation";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(
      "auth:register",
      ip,
      RATE_LIMITS.registerIp.max,
      RATE_LIMITS.registerIp.windowMs,
    );

    if (!rate.allowed) {
      return NextResponse.json(
        { message: "Too many attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const body = await req.json();

    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const nameCheck = validateFullName(body.full_name);

    if (!email || !password || !String(body.full_name ?? "").trim()) {
      return NextResponse.json(
        { message: "All fields are required." },
        { status: 400 },
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { message: "Enter a valid email address." },
        { status: 400 },
      );
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return NextResponse.json(
        { message: passwordCheck.error },
        { status: 400 },
      );
    }

    if (!nameCheck.valid) {
      return NextResponse.json(
        { message: nameCheck.error },
        { status: 400 },
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "Email is already registered." },
        { status: 409 },
      );
    }

    const hashedPassword = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: nameCheck.value,
      },
      select: { id: true },
    });

    return NextResponse.json(
      {
        message: "Account created successfully.",
        userId: user.id,
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: string }).code
        : undefined;
    if (code === "P2002") {
      return NextResponse.json(
        { message: "Email is already registered." },
        { status: 409 },
      );
    }

    console.error(error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
