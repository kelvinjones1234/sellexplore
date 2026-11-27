import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/src/lib/auth";
import {
  getAdminAdPoolDetail,
  listAdminNiches,
} from "@/src/lib/admin/ad-pools";
import AdPoolDetailClient from "../../components/ad-pool-detail-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ad Pool Details",
};

export default async function AdminAdPoolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [actor, { id }] = await Promise.all([
    requireAdminPage(["SUPER_ADMIN", "MODERATOR"]),
    params,
  ]);

  const [detail, niches] = await Promise.all([
    getAdminAdPoolDetail(id),
    listAdminNiches(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <AdPoolDetailClient
      initialDetail={detail}
      niches={niches}
      actorRole={actor.role}
    />
  );
}
