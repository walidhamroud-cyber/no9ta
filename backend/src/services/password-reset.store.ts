import { prisma } from "../config/prisma.js";
import type { PasswordResetStore } from "./password-reset.service.js";

/** Prisma implementation of the password reset store. */
export const prismaPasswordResetStore: PasswordResetStore = {
  findUserByEmail(email) {
    return prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    });
  },

  async createToken(userId, tokenHash, expiresAt) {
    await prisma.$transaction([
      // Only the latest link works: older unused links are discarded.
      prisma.passwordResetToken.deleteMany({ where: { userId, usedAt: null } }),
      prisma.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } }),
    ]);
  },

  findToken(tokenHash) {
    return prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });
  },

  async consumeToken(tokenId, userId, passwordHash, now) {
    return prisma.$transaction(async (tx) => {
      // The usedAt: null condition makes a second, concurrent use fail.
      const { count } = await tx.passwordResetToken.updateMany({
        where: { id: tokenId, usedAt: null },
        data: { usedAt: now },
      });

      if (count !== 1) {
        return false;
      }

      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      return true;
    });
  },
};
