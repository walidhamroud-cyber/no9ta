import type { NextFunction, Response } from "express";

import type { AuthRequest } from "./auth.middleware.js";

export type ShopRole = "OWNER" | "MANAGER" | "STAFF";

/** Returns the user's role in the coffee shop, or null when they are not a member. */
export type FindShopRole = (
  userId: string,
  coffeeShopId: string
) => Promise<ShopRole | null>;

/**
 * Rejects the request with 403 unless the authenticated user has one of the
 * allowed roles in the coffee shop of `req.params.coffeeShopId`.
 *
 * Mount it right after authenticateToken and BEFORE any upload middleware,
 * so a forbidden request is refused before its file is read, validated or
 * sent to Cloudinary.
 */
export function requireShopRole(
  allowedRoles: readonly ShopRole[],
  forbiddenMessage: string,
  findShopRole: FindShopRole
) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const { coffeeShopId } = req.params;

    if (!coffeeShopId) {
      return res.status(400).json({ message: "Coffee shop ID is required" });
    }

    try {
      const role = await findShopRole(req.user.userId, coffeeShopId);

      if (!role || !allowedRoles.includes(role)) {
        return res.status(403).json({ message: forbiddenMessage });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
