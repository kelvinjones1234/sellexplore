import { prisma } from "@/src/lib/prisma";
import {
  getExplorePageData,
  type ExploreFeaturedProduct,
  type ExplorePageData,
  type ExploreStore,
} from "@/src/actions/explore.actions";
import ShopConstellationLanding from "../components/shop-constellation-landing";

export const dynamic = "force-dynamic";

function formatNiche(niche: { name: string; description: string }): string {
  return niche.description
    ? `${niche.name}; ${niche.description}`
    : niche.name;
}

export default async function ExplorePage() {
  let data: ExplorePageData = {
    featuredStores: [],
    niches: [],
    totalStores: 0,
    stores: [],
    featuredProducts: [],
    banners: [],
  };

  let storesToShow: ExploreStore[] = [];
  let productsToShow: ExploreFeaturedProduct[] = [];

  try {
    data = await getExplorePageData();
    storesToShow = data.featuredStores;
    productsToShow = data.featuredProducts;

    if (storesToShow.length === 0) {
      const recentStores = await prisma.store.findMany({
        where: { maintenanceMode: false },
        select: {
          id: true,
          store_name: true,
          slug: true,
          logo: true,
          location: true,
          niche: { select: { name: true, description: true } },
          _count: { select: { products: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      });

      storesToShow = recentStores.map((row) => ({
        id: row.id,
        store_name: row.store_name,
        slug: row.slug,
        logo: row.logo?.trim() || null,
        location: row.location,
        niche: formatNiche(row.niche),
        products_count: row._count.products,
      }));
    }

    if (productsToShow.length === 0) {
      const recentProducts = await prisma.product.findMany({
        where: {
          availability: true,
          images: { some: {} },
          store: { maintenanceMode: false },
        },
        select: {
          id: true,
          slug: true,
          name: true,
          price: true,
          discountPrice: true,
          images: { select: { url: true, isThumbnail: true } },
          store: { select: { store_name: true, slug: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });

      productsToShow = recentProducts.map((product) => {
        const thumbnail =
          product.images.find((img) => img.isThumbnail)?.url ||
          product.images[0]?.url ||
          "";
        const price = Number(product.price);
        const discountPrice = product.discountPrice
          ? Number(product.discountPrice)
          : null;
        const has_discount =
          discountPrice !== null &&
          discountPrice > 0 &&
          discountPrice < price;

        return {
          id: product.id,
          slug: product.slug,
          name: product.name,
          store_name: product.store.store_name,
          store_slug: product.store.slug,
          thumbnail: thumbnail.trim(),
          price: price.toFixed(2),
          discount_price:
            discountPrice !== null ? discountPrice.toFixed(2) : null,
          has_discount,
          discount_percentage: has_discount
            ? Math.round(((price - (discountPrice as number)) / price) * 100)
            : 0,
        };
      });
    }
  } catch {
    // Render curated discovery showcase if DB is temporarily unreachable
  }

  return (
    <ShopConstellationLanding
      niches={data.niches}
      featuredStores={storesToShow}
      featuredProducts={productsToShow}
    />
  );
}
