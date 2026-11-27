import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getAuthStoreId } from "@/src/lib/auth";
import { checkRateLimit } from "@/src/lib/auth/rate-limit";
import {
  assertStoreNotSuspended,
  StoreSuspendedError,
} from "@/src/lib/store-suspension";

// Initialize the S3 client pointed at Cloudflare R2
const s3Client = new S3Client({
  region: "auto",
  endpoint: process.env.CLOUDFLARE_R2_BUCKET_ENDPOINT as string,
  credentials: {
    accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY as string,
    secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_KEY as string,
  },
});

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_MULTIPART_BYTES = MAX_SIZE_BYTES + 64 * 1024;

interface DetectedImageFormat {
  mime: string;
  ext: string;
}

function detectImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.length < 6) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // GIF: GIF87a or GIF89a
  const gifSig = buffer.subarray(0, 6).toString("ascii");
  if (gifSig === "GIF87a" || gifSig === "GIF89a") {
    return { mime: "image/gif", ext: "gif" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  // AVIF / HEIF container: ....ftypavif / ftypavis / ftypmif1
  if (
    buffer.length >= 12 &&
    buffer.subarray(4, 8).toString("ascii") === "ftyp"
  ) {
    const brand = buffer.subarray(8, 12).toString("ascii");
    if (brand === "avif" || brand === "avis") {
      return { mime: "image/avif", ext: "avif" };
    }
  }

  return null;
}

export async function POST(request: Request) {
  try {
    // Require an authenticated seller with a store before accepting files.
    let storeId: string;
    try {
      storeId = await getAuthStoreId();
      await assertStoreNotSuspended(storeId);
    } catch (err) {
      if (err instanceof StoreSuspendedError) {
        return NextResponse.json({ error: err.message }, { status: 403 });
      }
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = checkRateLimit("api:upload", storeId, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BYTES) {
        return NextResponse.json(
          { error: "Image must be 5MB or smaller." },
          { status: 413 },
        );
      }
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5MB or smaller." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.byteLength <= 0 || buffer.byteLength > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5MB or smaller." },
        { status: 400 },
      );
    }

    const detected = detectImageFormat(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: "Only valid image files (JPG, PNG, WebP, GIF, AVIF) are allowed." },
        { status: 400 },
      );
    }

    // Generate collision-proof object key scoped to the seller's store with extension
    // derived strictly from magic-byte detection.
    const uniqueFileName = `${storeId}/${randomUUID()}.${detected.ext}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.CLOUDFLARE_R2_BUCKET as string,
        Key: uniqueFileName,
        Body: buffer,
        ContentType: detected.mime,
      }),
    );

    const domain = (process.env.NEXT_PUBLIC_R2_PUBLIC_DOMAIN || "").replace(
      /\/+$/,
      "",
    );
    const publicUrl = `${domain}/${uniqueFileName}`;

    return NextResponse.json({ success: true, url: publicUrl });
  } catch (error) {
    console.error(
      "R2 Upload Error:",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 },
    );
  }
}
