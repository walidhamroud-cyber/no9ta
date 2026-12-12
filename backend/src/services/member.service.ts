import { prisma } from "../config/prisma.js";

interface AddMemberInput {
  email: string;
  role: "MANAGER" | "STAFF";
}

export async function addCoffeeShopMember(
  currentUserId: string,
  coffeeShopId: string,
  data: AddMemberInput
) {
  const currentMembership =
    await prisma.coffeeShopMember.findUnique({
      where: {
        userId_coffeeShopId: {
          userId: currentUserId,
          coffeeShopId,
        },
      },
    });

  if (!currentMembership) {
    throw new Error("NOT_MEMBER");
  }

  if (currentMembership.role !== "OWNER") {
    throw new Error("FORBIDDEN");
  }

  const user = await prisma.user.findUnique({
    where: {
      email: data.email.trim().toLowerCase(),
    },

    select: {
      id: true,
      name: true,
      email: true,
    },
  });

  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  const existingMembership =
    await prisma.coffeeShopMember.findUnique({
      where: {
        userId_coffeeShopId: {
          userId: user.id,
          coffeeShopId,
        },
      },
    });

  if (existingMembership) {
    throw new Error("ALREADY_MEMBER");
  }

  const membership =
    await prisma.coffeeShopMember.create({
      data: {
        userId: user.id,
        coffeeShopId,
        role: data.role,
      },

      select: {
        id: true,
        role: true,
        createdAt: true,

        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

  return membership;
}
export async function getCoffeeShopMembers(
  currentUserId: string,
  coffeeShopId: string
) {
  const currentMembership =
    await prisma.coffeeShopMember.findUnique({
      where: {
        userId_coffeeShopId: {
          userId: currentUserId,
          coffeeShopId,
        },
      },
    });

  if (!currentMembership) {
    throw new Error("NOT_MEMBER");
  }

  return prisma.coffeeShopMember.findMany({
    where: {
      coffeeShopId,
    },

    select: {
      id: true,
      role: true,
      createdAt: true,

      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },

    orderBy: {
      createdAt: "asc",
    },
  });
}
export async function updateMemberRole(
  currentUserId: string,
  coffeeShopId: string,
  memberId: string,
  role: "MANAGER" | "STAFF"
) {
  const currentMembership =
    await prisma.coffeeShopMember.findUnique({
      where: {
        userId_coffeeShopId: {
          userId: currentUserId,
          coffeeShopId,
        },
      },
    });

  if (!currentMembership) {
    throw new Error("NOT_MEMBER");
  }

  if (currentMembership.role !== "OWNER") {
    throw new Error("FORBIDDEN");
  }

  const member =
    await prisma.coffeeShopMember.findFirst({
      where: {
        id: memberId,
        coffeeShopId,
      },
    });

  if (!member) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  if (member.role === "OWNER") {
    throw new Error("CANNOT_CHANGE_OWNER");
  }

  return prisma.coffeeShopMember.update({
    where: {
      id: memberId,
    },

    data: {
      role,
    },

    select: {
      id: true,
      role: true,
      createdAt: true,

      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });
}
export async function removeCoffeeShopMember(
  currentUserId: string,
  coffeeShopId: string,
  memberId: string
) {
  const currentMembership =
    await prisma.coffeeShopMember.findUnique({
      where: {
        userId_coffeeShopId: {
          userId: currentUserId,
          coffeeShopId,
        },
      },
    });

  if (!currentMembership) {
    throw new Error("NOT_MEMBER");
  }

  if (currentMembership.role !== "OWNER") {
    throw new Error("FORBIDDEN");
  }

  const member =
    await prisma.coffeeShopMember.findFirst({
      where: {
        id: memberId,
        coffeeShopId,
      },
    });

  if (!member) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  if (member.role === "OWNER") {
    throw new Error("CANNOT_REMOVE_OWNER");
  }

  await prisma.coffeeShopMember.delete({
    where: {
      id: memberId,
    },
  });

  return {
    success: true,
  };
}