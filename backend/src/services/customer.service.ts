import { prisma } from "../config/prisma.js";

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

  const existingCustomer =
    await prisma.customer.findUnique({
      where: {
        coffeeShopId_phone: {
          coffeeShopId,
          phone: data.phone.trim(),
        },
      },
    });

  if (existingCustomer) {
    throw new Error("CUSTOMER_ALREADY_EXISTS");
  }

  return prisma.customer.create({
    data: {
      coffeeShopId,
      name: data.name?.trim() || null,
      phone: data.phone.trim(),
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