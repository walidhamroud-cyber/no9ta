import { prisma } from "../config/prisma.js";

interface CreateProductInput {
  name: string;
  description?: string;
  price: number;
  imageUrl: string;
  imagePublicId: string;
  pointsReward?: number;
}

export async function createProduct(
  userId: string,
  coffeeShopId: string,
  data: CreateProductInput
) {
  const membership = await prisma.coffeeShopMember.findUnique({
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

  if (
    membership.role !== "OWNER" &&
    membership.role !== "MANAGER"
  ) {
    throw new Error("FORBIDDEN");
  }

const product = await prisma.product.create({
  data: {
    coffeeShopId,
    name: data.name.trim(),
    description: data.description?.trim() || null,
    price: data.price,
    imageUrl: data.imageUrl,
    imagePublicId: data.imagePublicId,
    pointsReward: data.pointsReward ?? 0,
  },

  select: {
    id: true,
    name: true,
    description: true,
    price: true,
    imageUrl: true,
    imagePublicId: true,
    pointsReward: true,
    isActive: true,
    createdAt: true,
  },
});
  

  return product;
}
export async function getProductsByCoffeeShop(
  coffeeShopId: string
) {
  return prisma.product.findMany({
    where: {
      coffeeShopId,
      isActive: true,
    },

    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      imageUrl: true,
      pointsReward: true,
      isActive: true,
      createdAt: true,
    },

    orderBy: {
      createdAt: "desc",
    },
  });
}
interface UpdateProductInput {
  name?: string;
  description?: string;
  price?: number;
  pointsReward?: number;
  isActive?: boolean;
}

export async function updateProduct(
  userId: string,
  coffeeShopId: string,
  productId: string,
  data: UpdateProductInput
) {
  const membership = await prisma.coffeeShopMember.findUnique({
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

  if (
    membership.role !== "OWNER" &&
    membership.role !== "MANAGER"
  ) {
    throw new Error("FORBIDDEN");
  }

  const existingProduct = await prisma.product.findFirst({
    where: {
      id: productId,
      coffeeShopId,
    },
  });

  if (!existingProduct) {
    throw new Error("PRODUCT_NOT_FOUND");
  }

  return prisma.product.update({
    where: {
      id: productId,
    },

    data: {
      ...(data.name !== undefined && {
        name: data.name.trim(),
      }),

      ...(data.description !== undefined && {
        description: data.description.trim() || null,
      }),

      ...(data.price !== undefined && {
        price: data.price,
      }),

      ...(data.pointsReward !== undefined && {
        pointsReward: data.pointsReward,
      }),

      ...(data.isActive !== undefined && {
        isActive: data.isActive,
      }),
    },

    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      imageUrl: true,
      pointsReward: true,
      isActive: true,
      updatedAt: true,
    },
  });
}