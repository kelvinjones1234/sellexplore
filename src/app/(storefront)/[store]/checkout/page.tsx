// src/app/(storefront)/[store]/checkout/page.tsx
//
// Unified storefront checkout route (`/checkout` on subdomains or
// `/{store}/checkout` on apex). Resolves vendor brand tokens and checkout
// capabilities server-side and mounts `UnifiedCheckoutFlow`.

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getPublicStoreCheckoutConfigAction } from "@/src/actions/public-store.actions";
import { UnifiedCheckoutFlow } from "@/src/components/checkout/UnifiedCheckoutFlow";
import { resolveStoreCheckoutTheme } from "@/src/lib/checkout/resolve-store-checkout-theme";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Checkout",
  robots: NOINDEX_ROBOTS,
};

interface UnifiedCheckoutPageProps {
  params: Promise<{ store: string }>;
}

export default async function UnifiedCheckoutPage({
  params,
}: UnifiedCheckoutPageProps) {
  const { store: storeSlug } = await params;
  const requestHeaders = await headers();

  const [resolvedTheme, config] = await Promise.all([
    resolveStoreCheckoutTheme(storeSlug, {
      previewParam: requestHeaders.get("x-draft-preview") ?? undefined,
      previewThemeIdParam: requestHeaders.get("x-preview-theme-id"),
    }),
    getPublicStoreCheckoutConfigAction(storeSlug),
  ]);

  if (!resolvedTheme) {
    notFound();
  }

  return (
    <UnifiedCheckoutFlow
      store={{
        id: resolvedTheme.store.id,
        slug: resolvedTheme.store.slug,
        name: resolvedTheme.store.name,
        logo: resolvedTheme.store.logo,
      }}
      initialConfig={{
        onlinePaymentsEnabled: config.success
          ? config.onlinePaymentsEnabled
          : false,
        whatsappPhone: config.whatsappPhone ?? null,
        areas: config.success ? config.areas : [],
      }}
      surfaceCopy={resolvedTheme.surfaceCopy}
    />
  );
}
