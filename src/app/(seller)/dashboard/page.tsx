import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SellerDashboardRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const range = firstString(params.range);
  const emailVerified = firstString(params.emailVerified);
  const nextParams = new URLSearchParams();
  if (range) nextParams.set("range", range);
  if (emailVerified === "1") nextParams.set("emailVerified", "1");
  const qs = nextParams.toString();
  redirect(qs ? `/dashboard/overview?${qs}` : "/dashboard/overview");
}
