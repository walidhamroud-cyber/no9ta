import { prisma } from "../config/prisma.js";
import type { FindShopRole } from "../middlewares/shop-role.middleware.js";

/** Role of a user in a coffee shop, read from the database (null if not a member). */
export const findShopRoleInDb: FindShopRole = async (userId, coffeeShopId) => {
  const membership = await prisma.coffeeShopMember.findUnique({
    where: {
      userId_coffeeShopId: {
        userId,
        coffeeShopId,
      },
    },
    select: { role: true },
  });

  return membership?.role ?? null;
};
