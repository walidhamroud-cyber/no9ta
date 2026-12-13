import { prisma } from "../config/prisma.js";

interface CreateCoffeeShopInput {
  name: string;
  phone?: string;
  address?: string;
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function generateUniqueSlug(name: string): Promise<string> {
  const baseSlug = slugify(name) || "coffee-shop";

  let slug = baseSlug;
  let counter = 1;

  while (
    await prisma.coffeeShop.findUnique({
      where: { slug },
      select: { id: true },
    })
  ) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
}

export async function createCoffeeShop(
  ownerId: string,
  data: CreateCoffeeShopInput
) {
  const slug = await generateUniqueSlug(data.name);

  const coffeeShop = await prisma.coffeeShop.create({
    data: {
      name: data.name.trim(),
      slug,
      phone: data.phone?.trim() || null,
      address: data.address?.trim() || null,

      members: {
        create: {
          userId: ownerId,
          role: "OWNER",
        },
      },
    },

    select: {
      id: true,
      name: true,
      slug: true,
      phone: true,
      address: true,
      createdAt: true,

      updatedAt: true,
    },
  });

  // Same shape as getMyCoffeeShops(): the creator is the OWNER of the new shop.
  return {
    ...coffeeShop,
    role: "OWNER" as const,
  };
}
export async function getMyCoffeeShops(userId: string) {
  const memberships = await prisma.coffeeShopMember.findMany({
    where: {
      userId,
    },

    select: {
      role: true,

      coffeeShop: {
        select: {
          id: true,
          name: true,
          slug: true,
          phone: true,
          address: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },

    orderBy: {
      createdAt: "desc",
    },
  });

  return memberships.map((membership) => ({
    ...membership.coffeeShop,
    role: membership.role,
  }));
}