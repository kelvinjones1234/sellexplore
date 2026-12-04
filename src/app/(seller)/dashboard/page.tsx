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
  redirect(
    range
      ? `/dashboard/overview?range=${encodeURIComponent(range)}`
      : "/dashboard/overview",
  );
}
