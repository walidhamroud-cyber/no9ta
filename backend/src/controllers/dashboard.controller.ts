import type { Response } from "express";

import type { AuthRequest } from "../middlewares/auth.middleware.js";

import {
  getDashboardStats,
} from "../services/dashboard.service.js";

export async function getStats(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { coffeeShopId } = req.params;

    if (!coffeeShopId) {
      return res.status(400).json({
        message: "Coffee shop ID is required",
      });
    }

    const stats = await getDashboardStats(
      req.user.userId,
      coffeeShopId
    );

    return res.status(200).json({
      stats,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to view dashboard stats",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}