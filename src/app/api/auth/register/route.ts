// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import { RATE_LIMITS } from "@/src/lib/auth/config";
import { hashPassword } from "@/src/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";
import {
  isValidEmail,
  normalizeEmail,
  splitFullName,
  validateFullName,
  validatePassword,
} from "@/src/lib/auth/validation";
import { issueEmailVerificationLink } from "@/src/lib/auth/email-verification";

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

    const platformSettings = await getPlatformSettings();
    if (!platformSettings.allowNewSignups) {
      return NextResponse.json(
        {
          message:
            "New registrations are temporarily paused. Please try again later.",
        },
        { status: 503 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
      return NextResponse.json(
        { message: "Invalid request payload." },
        { status: 400 },
      );
    }

    const body = rawBody as Record<string, unknown>;
    const email = normalizeEmail(typeof body.email === "string" ? body.email : "");
    const password = typeof body.password === "string" ? body.password : "";
    const rawFullName = typeof body.full_name === "string" ? body.full_name : "";
    const nameCheck = validateFullName(rawFullName);

    if (!email || !password || !rawFullName.trim()) {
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

    // Compute password hash up-front so existing-email vs new-email branches pay
    // uniform bcrypt CPU timing before returning.
    const [existingUser, hashedPassword] = await Promise.all([
      prisma.user.findUnique({
        where: { email },
        select: { id: true },
      }),
      hashPassword(password),
    ]);

    if (existingUser) {
      return NextResponse.json(
        { message: "Email is already registered." },
        { status: 409 },
      );
    }

    const { firstName, lastName } = splitFullName(nameCheck.value);

    const createdUser = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: nameCheck.value,
        firstName: firstName || null,
        lastName: lastName || null,
        notifications: { new_order: true },
      },
      select: { id: true, email: true, name: true },
    });

    let verificationEmailSent = false;
    try {
      const verifyResult = await issueEmailVerificationLink(
        createdUser.id,
        createdUser.email,
        {
          recipientName: createdUser.name,
          source: "signup",
        },
      );
      verificationEmailSent = verifyResult.ok;
      if (!verifyResult.ok) {
        console.error(
          "[auth/register] verification email failed:",
          verifyResult.error,
        );
      }
    } catch (emailErr: unknown) {
      console.error(
        "[auth/register] verification email error:",
        emailErr instanceof Error ? emailErr.message : "unknown",
      );
    }

    const response = NextResponse.json(
      {
        message: "Account created successfully.",
        redirectTo: "/verify-email",
        email: createdUser.email,
        verificationEmailSent,
      },
      { status: 201 },
    );

    response.cookies.set({
      name: "riff_pending_verify_email",
      value: createdUser.email,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/verify-email",
      maxAge: 60 * 30,
    });

    return response;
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

    console.error(
      "[auth/register] error:",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
