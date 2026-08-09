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
  const existing = await prisma.customer.findFirst({
    where: { storeId, phone },
  });

  if (existing) {
    return prisma.customer.update({
      where: { id: existing.id },
      data: { name, email: email || null, address: address || "" },
    });
  }

  return prisma.customer.create({
    data: {
      storeId,
      name,
      phone,
      email: email || null,
      address: address || "",
    },
  });
}
