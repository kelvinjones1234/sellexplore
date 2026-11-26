"use server";

import { prisma } from "@/src/lib/prisma";

interface NicheResult {
  success: boolean;
  message: string;
  niches?: {
    id: string;
    name: string;
  }[];
}

export async function getNichesAction(): Promise<NicheResult> {
  try {
    const niches = await prisma.niche.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return {
      success: true,
      message: "Niches fetched successfully.",
      niches,
    };
  } catch (error) {
    console.error("[GET_NICHES_ERROR]", error);
    return {
      success: false,
      message: "Failed to fetch niches.",
      niches: [],
    };
  }
}
