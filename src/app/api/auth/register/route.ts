// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { prisma } from "@/src/lib/prisma";

// Simple in-memory rate limiter (per IP) for the public registration endpoint.
// Suitable for a single-instance deployment; replace with a shared store
// (Upstash/Redis) when running multiple instances.
const REGISTER_MAX = 10; // attempts per window
const REGISTER_WINDOW_MS = 60_000;

const registerAttempts = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - REGISTER_WINDOW_MS;
  const timestamps = (registerAttempts.get(ip) || []).filter(
    (t) => t > windowStart,
  );

  if (timestamps.length >= REGISTER_MAX) {
    registerAttempts.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  registerAttempts.set(ip, timestamps);
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { message: "Too many attempts. Please try again later." },
        { status: 429 },
      );
    }

    const body = await req.json();

    // Validation
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const password = body.password as string;
    const full_name = body.full_name as string;

    if (!email || !password || !full_name) {
      return NextResponse.json(
        { message: "All fields are required." },
        { status: 400 },
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { message: "Enter a valid email address." },
        { status: 400 },
      );
    }

    if (String(password).length < 8) {
      return NextResponse.json(
        { message: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }

    if (String(full_name).trim().length < 2) {
      return NextResponse.json(
        { message: "Enter your full name." },
        { status: 400 },
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "Email is already registered." },
        { status: 409 },
      );
    }

    // Hash password
    const hashedPassword = await hash(password, 12);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: full_name,
      },
    });

    return NextResponse.json(
      {
        message: "Account created successfully.",
        userId: user.id,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
