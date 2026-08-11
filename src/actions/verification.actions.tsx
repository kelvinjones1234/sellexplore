"use server";

import { prisma } from "@/src/lib/prisma";
import { getAuthStoreId } from "@/src/lib/server-auth";
import { errorMessage } from "@/src/lib/error-message";
import { verifyBvn, verifyNin, isKycDemo } from "@/src/lib/korapay/korapay";
import { encryptSensitive, maskSensitive } from "@/src/lib/kyc-crypto";

// ----------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------

async function getOrCreateVerification(storeId: string) {
  return prisma.storeVerification.upsert({
    where: { storeId },
    update: {},
    create: { storeId },
  });
}

// ----------------------------------------------------------------------
// READ: verification summary (wizard rehydration)
// ----------------------------------------------------------------------

export async function getVerificationSummaryAction() {
  try {
    const storeId = await getAuthStoreId();
    const verification = await getOrCreateVerification(storeId);

    return {
      success: true as const,
      summary: {
        first_name: verification.firstName ?? "",
        last_name: verification.lastName ?? "",
        bvn: maskSensitive(verification.bvn ?? ""),
        nin: maskSensitive(verification.nin ?? ""),
        state: verification.state ?? "",
        lga: verification.lga ?? "",
        city: verification.city ?? "",
        street: verification.street ?? "",
        bvn_verified: verification.bvnVerified,
        nin_verified: verification.ninVerified,
        status: verification.status,
      },
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// KYC steps
// ----------------------------------------------------------------------

export async function submitNameAction(input: {
  first_name: string;
  last_name: string;
}): Promise<
  | { success: true; first_name: string; last_name: string }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const firstName = input.first_name.trim();
    const lastName = input.last_name.trim();
    if (!firstName || !lastName)
      throw new Error("First and last names are required.");

    const verification = await getOrCreateVerification(storeId);
    await prisma.storeVerification.update({
      where: { id: verification.id },
      data: { firstName, lastName },
    });

    return { success: true, first_name: firstName, last_name: lastName };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

export async function submitBvnAction(input: {
  bvn: string;
}): Promise<
  | {
      success: true;
      verified: boolean;
      confidence: string;
      message: string;
      bvn: string;
    }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const bvn = input.bvn.trim();

    const verification = await getOrCreateVerification(storeId);
    const firstName = verification.firstName ?? "";
    const lastName = verification.lastName ?? "";

    const result = await verifyBvn({ bvn, firstName, lastName });

    await prisma.storeVerification.update({
      where: { id: verification.id },
      data: {
        bvn: encryptSensitive(bvn),
        bvnVerified: result.verified,
        provider: isKycDemo() ? "demo" : "korapay",
      },
    });

    return {
      success: true as const,
      verified: result.verified,
      confidence: result.verified ? "High" : "Low",
      message: result.verified
        ? "BVN verified successfully."
        : "Verification failed. The name provided did not match the name on record.",
      bvn: maskSensitive(bvn),
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

export async function submitNinAction(input: {
  nin: string;
}): Promise<
  | {
      success: true;
      verified: boolean;
      confidence: string;
      message: string;
      nin: string;
    }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const nin = input.nin.trim();

    const verification = await getOrCreateVerification(storeId);
    const firstName = verification.firstName ?? "";
    const lastName = verification.lastName ?? "";

    const result = await verifyNin({ nin, firstName, lastName });

    await prisma.storeVerification.update({
      where: { id: verification.id },
      data: {
        nin: encryptSensitive(nin),
        ninVerified: result.verified,
        provider: isKycDemo() ? "demo" : "korapay",
      },
    });

    return {
      success: true as const,
      verified: result.verified,
      confidence: result.verified ? "High" : "Low",
      message: result.verified
        ? "NIN verified successfully."
        : "Verification failed. The name provided did not match the name on record.",
      nin: maskSensitive(nin),
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

export async function submitAddressAction(input: {
  state: string;
  lga: string;
  city: string;
  street: string;
}): Promise<
  | { success: true; state: string; lga: string; city: string; street: string }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const state = input.state.trim();
    const lga = input.lga.trim();
    const city = input.city.trim();
    const street = input.street.trim();

    if (!state || !lga || !city || !street)
      throw new Error("All address fields are required.");

    const verification = await getOrCreateVerification(storeId);
    await prisma.storeVerification.update({
      where: { id: verification.id },
      data: { state, lga, city, street },
    });

    return { success: true, state, lga, city, street };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// SUBMIT: finalize wizard
// ----------------------------------------------------------------------

export async function submitVerificationAction(): Promise<
  | { success: true; message: string }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const verification = await getOrCreateVerification(storeId);

    if (
      !verification.firstName ||
      !verification.lastName ||
      !verification.bvn ||
      !verification.nin ||
      !verification.state ||
      !verification.lga ||
      !verification.city ||
      !verification.street
    ) {
      throw new Error("Complete every verification step before submitting.");
    }

    if (!verification.bvnVerified || !verification.ninVerified) {
      throw new Error(
        "Both BVN and NIN must be verified before submitting.",
      );
    }

    await prisma.storeVerification.update({
      where: { id: verification.id },
      data: { status: "submitted" },
    });

    return {
      success: true,
      message: "Verification submitted. Review may take up to 48 hours.",
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}