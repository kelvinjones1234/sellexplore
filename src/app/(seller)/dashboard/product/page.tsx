import React from 'react'
import ProductsPage from './components/ProductsPage'
import { getAuthStoreId } from "@/src/lib/server-auth"
import { prisma } from "@/src/lib/prisma"

const ProductPage = async () => {
  let storeSlug: string | null = null
  try {
    const storeId = await getAuthStoreId()
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { slug: true },
    })
    storeSlug = store?.slug ?? null
  } catch {
    storeSlug = null
  }
  return <ProductsPage storeSlug={storeSlug} />
}

export default ProductPage
