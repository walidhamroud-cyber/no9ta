import { prisma } from "../config/prisma.js";
import { normalizeMoroccanPhone } from "../utils/phone.js";

interface CreateCustomerInput {
  name?: string;
  phone: string;
}

export async function createCustomer(
  userId: string,
  coffeeShopId: string,
  data: CreateCustomerInput
) {
  const membership =
    await prisma.coffeeShopMember.findUnique({
      where: {
        userId_coffeeShopId: {
          userId,
          coffeeShopId,
        },
      },
    });

  if (!membership) {
    throw new Error("NOT_MEMBER");
  }

  const phone = normalizeMoroccanPhone(data.phone);

  if (!phone) {
    throw new Error("INVALID_PHONE");
  }

  // Compare against normalised numbers: customers created before normalisation
  // may be stored as "+212 600 111 222" or "0600111222".
  const existingPhones = await prisma.customer.findMany({
    where: { coffeeShopId },
    select: { phone: true },
  });

  const alreadyUsed = existingPhones.some(
    (customer) =>
      (normalizeMoroccanPhone(customer.phone) ?? customer.phone) === phone
  );

  if (alreadyUsed) {
    throw new Error("CUSTOMER_ALREADY_EXISTS");
  }

  return prisma.customer.create({
    data: {
      coffeeShopId,
      name: data.name?.trim() || null,
      phone,
    },

    select: {
      id: true,
      name: true,
      phone: true,
      pointsBalance: true,
      createdAt: true,
    },
  });
}
export async function getCustomersByCoffeeShop(
  userId: string,
  coffeeShopId: string
) {
  const membership =
    await prisma.coffeeShopMember.findUnique({
      where: {
        userId_coffeeShopId: {
          userId,
          coffeeShopId,
        },
      },
    });

  if (!membership) {
    throw new Error("NOT_MEMBER");
  }

  return prisma.customer.findMany({
    where: {
      coffeeShopId,
    },

    select: {
      id: true,
      name: true,
      phone: true,
      pointsBalance: true,
      createdAt: true,
    },

    orderBy: {
      createdAt: "desc",
    },
  });
}