import { prisma } from "../config/prisma.js";

export async function earnPointsFromProduct(
  userId: string,
  coffeeShopId: string,
  customerId: string,
  productId: string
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

  const customer = await prisma.customer.findFirst({
    where: {
      id: customerId,
      coffeeShopId,
    },
  });

  if (!customer) {
    throw new Error("CUSTOMER_NOT_FOUND");
  }

  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      coffeeShopId,
      isActive: true,
    },
  });

  if (!product) {
    throw new Error("PRODUCT_NOT_FOUND");
  }

  if (product.pointsReward <= 0) {
    throw new Error("NO_POINTS_REWARD");
  }

  const result = await prisma.$transaction(async (tx) => {
    const transaction = await tx.pointTransaction.create({
      data: {
        customerId,
        coffeeShopId,
        productId,
        type: "EARN",
        points: product.pointsReward,
        note: `Points earned from product: ${product.name}`,
      },
    });

    const updatedCustomer = await tx.customer.update({
      where: {
        id: customerId,
      },

      data: {
        pointsBalance: {
          increment: product.pointsReward,
        },
      },

      select: {
        id: true,
        name: true,
        phone: true,
        pointsBalance: true,
      },
    });

    return {
      transaction,
      customer: updatedCustomer,
    };
  });

  return result;
}
export async function getCustomerTransactions(
  userId: string,
  coffeeShopId: string,
  customerId: string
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

  const customer = await prisma.customer.findFirst({
    where: {
      id: customerId,
      coffeeShopId,
    },
  });

  if (!customer) {
    throw new Error("CUSTOMER_NOT_FOUND");
  }

  return prisma.pointTransaction.findMany({
    where: {
      customerId,
      coffeeShopId,
    },

    select: {
      id: true,
      type: true,
      points: true,
      note: true,
      createdAt: true,

      product: {
        select: {
          id: true,
          name: true,
        },
      },
    },

    orderBy: {
      createdAt: "desc",
    },
  });
}
export async function redeemPoints(
  userId: string,
  coffeeShopId: string,
  customerId: string,
  points: number,
  note?: string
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

  const customer = await prisma.customer.findFirst({
    where: {
      id: customerId,
      coffeeShopId,
    },
  });

  if (!customer) {
    throw new Error("CUSTOMER_NOT_FOUND");
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const updateResult =
        await tx.customer.updateMany({
          where: {
            id: customerId,
            coffeeShopId,

            pointsBalance: {
              gte: points,
            },
          },

          data: {
            pointsBalance: {
              decrement: points,
            },
          },
        });

      if (updateResult.count === 0) {
        throw new Error("INSUFFICIENT_POINTS");
      }

      const transaction =
        await tx.pointTransaction.create({
          data: {
            customerId,
            coffeeShopId,
            type: "REDEEM",
            points: -points,
            note:
              note?.trim() ||
              `Redeemed ${points} points`,
          },
        });

      const updatedCustomer =
        await tx.customer.findUnique({
          where: {
            id: customerId,
          },

          select: {
            id: true,
            name: true,
            phone: true,
            pointsBalance: true,
          },
        });

      return {
        transaction,
        customer: updatedCustomer,
      };
    }
  );

  return result;
}
export async function getCoffeeShopTransactions(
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

  return prisma.pointTransaction.findMany({
    where: {
      coffeeShopId,
    },

    select: {
      id: true,
      type: true,
      points: true,
      note: true,
      createdAt: true,

      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
        },
      },

      product: {
        select: {
          id: true,
          name: true,
        },
      },
    },

    orderBy: {
      createdAt: "desc",
    },
  });
}