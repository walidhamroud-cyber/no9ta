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
const productSelect = {
  id: true,
  name: true,
  description: true,
  price: true,
  imageUrl: true,
  pointsReward: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface ProductChanges {
  name?: string;
  description?: string | null;
  price?: number;
  pointsReward?: number;
  isActive?: boolean;
  imageUrl?: string;
  imagePublicId?: string;
}

/** Data access for product listing and updates (Prisma in the app, in-memory in tests). */
export interface ProductStore {
  list(coffeeShopId: string, isActive: boolean): Promise<unknown[]>;
  findImage(coffeeShopId: string, productId: string): Promise<{ imagePublicId: string } | null>;
  update(productId: string, data: ProductChanges): Promise<unknown>;
}

export const prismaProductStore: ProductStore = {
  list(coffeeShopId, isActive) {
    return prisma.product.findMany({
      where: { coffeeShopId, isActive },
      select: productSelect,
      orderBy: isActive ? { createdAt: "desc" } : { updatedAt: "desc" },
    });
  },

  findImage(coffeeShopId, productId) {
    return prisma.product.findFirst({
      where: { id: productId, coffeeShopId },
      select: { imagePublicId: true },
    });
  },

  update(productId, data) {
    return prisma.product.update({
      where: { id: productId },
      data,
      select: productSelect,
    });
  },
};

export function getProductsByCoffeeShop(store: ProductStore, coffeeShopId: string, archived = false) {
  return store.list(coffeeShopId, !archived);
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  price?: number;
  pointsReward?: number;
  isActive?: boolean;
}

export interface ImageStorage {
  upload(buffer: Buffer): Promise<{ secure_url: string; public_id: string }>;
  remove(publicId: string): Promise<void>;
}

/**
 * Updates a product (role already checked by the route). With a new image,
 * the image is uploaded first; the old one is deleted once the database is
 * updated, and the new one is deleted if the database update fails.
 */
export async function updateProduct(
  deps: { store: ProductStore; images: ImageStorage },
  coffeeShopId: string,
  productId: string,
  data: UpdateProductInput,
  image?: Buffer
) {
  const existing = await deps.store.findImage(coffeeShopId, productId);

  if (!existing) {
    throw new Error("PRODUCT_NOT_FOUND");
  }

  const changes: ProductChanges = {
    ...(data.name !== undefined && { name: data.name.trim() }),
    ...(data.description !== undefined && { description: data.description.trim() || null }),
    ...(data.price !== undefined && { price: data.price }),
    ...(data.pointsReward !== undefined && { pointsReward: data.pointsReward }),
    ...(data.isActive !== undefined && { isActive: data.isActive }),
  };

  if (!image) {
    return deps.store.update(productId, changes);
  }

  const uploaded = await deps.images.upload(image);

  let product: unknown;

  try {
    product = await deps.store.update(productId, {
      ...changes,
      imageUrl: uploaded.secure_url,
      imagePublicId: uploaded.public_id,
    });
  } catch (error) {
    await deps.images.remove(uploaded.public_id).catch((cleanupError) => {
      console.error("Cloudinary cleanup failed:", cleanupError);
    });
    throw error;
  }

  if (existing.imagePublicId) {
    await deps.images.remove(existing.imagePublicId).catch((cleanupError) => {
      console.error("Old product image could not be deleted:", cleanupError);
    });
  }

  return product;
}
