import type { Metadata } from "next";
import { requireAdminPage } from "@/src/lib/auth";
import { listAdminAdPools, listAdminNiches } from "@/src/lib/admin/ad-pools";
import AdPoolsClient from "../components/ad-pools-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Niche Ad Pools",
};

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminAdPoolsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [actor, params] = await Promise.all([
    requireAdminPage(["SUPER_ADMIN", "MODERATOR"]),
    searchParams,
  ]);

  const q = firstString(params.q).trim();
  const status = firstString(params.status).trim() || "all";
  const nicheId = firstString(params.nicheId).trim() || "all";

  const [initialPools, niches] = await Promise.all([
    listAdminAdPools({ q, status, nicheId }),
    listAdminNiches(),
  ]);

  return (
    <AdPoolsClient
      initialPools={initialPools}
      niches={niches}
      initialQuery={{ q, status, nicheId }}
      actorRole={actor.role}
    />
  );
}
