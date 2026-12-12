import { prisma } from "../config/prisma.js";

export async function getDashboardStats(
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

  const [
    totalCustomers,
    totalProducts,
    totalTransactions,
    earnAggregation,
    redeemAggregation,
    balanceAggregation,
  ] = await Promise.all([
    prisma.customer.count({
      where: {
        coffeeShopId,
      },
    }),

    prisma.product.count({
      where: {
        coffeeShopId,
        isActive: true,
      },
    }),

    prisma.pointTransaction.count({
      where: {
        coffeeShopId,
      },
    }),

    prisma.pointTransaction.aggregate({
      where: {
        coffeeShopId,
        type: "EARN",
      },

      _sum: {
        points: true,
      },
    }),

    prisma.pointTransaction.aggregate({
      where: {
        coffeeShopId,
        type: "REDEEM",
      },

      _sum: {
        points: true,
      },
    }),

    prisma.customer.aggregate({
      where: {
        coffeeShopId,
      },

      _sum: {
        pointsBalance: true,
      },
    }),
  ]);

  return {
    totalCustomers,
    totalProducts,

    totalPointsEarned:
      earnAggregation._sum.points ?? 0,

    totalPointsRedeemed:
      Math.abs(
        redeemAggregation._sum.points ?? 0
      ),

    activePointsBalance:
      balanceAggregation._sum.pointsBalance ?? 0,

    totalTransactions,
  };
}