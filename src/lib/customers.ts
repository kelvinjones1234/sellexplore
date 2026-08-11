import { prisma } from "@/src/lib/prisma";

interface FindOrCreateCustomerInput {
  storeId: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
}

export async function findOrCreateCustomer({
  storeId,
  name,
  phone,
  email,
  address,
}: FindOrCreateCustomerInput) {
  // Atomic upsert against the unique (storeId, phone) constraint — no
  // read-then-write race that could create duplicate customers.
  return prisma.customer.upsert({
    where: { storeId_phone: { storeId, phone } },
    update: { name, email: email || null, address: address || "" },
    create: {
      storeId,
      name,
      phone,
      email: email || null,
      address: address || "",
    },
  });
}
