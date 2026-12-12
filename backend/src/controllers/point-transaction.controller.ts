import type { Response } from "express";

import type { AuthRequest } from "../middlewares/auth.middleware.js";

import {
  earnPointsFromProduct,
  getCustomerTransactions,
  getCoffeeShopTransactions,
  redeemPoints,
} from "../services/point-transaction.service.js";

export async function earn(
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

    const {
      customerId,
      productId,
    } = req.body;

    if (!coffeeShopId) {
      return res.status(400).json({
        message: "Coffee shop ID is required",
      });
    }

    if (!customerId) {
      return res.status(400).json({
        message: "Customer ID is required",
      });
    }

    if (!productId) {
      return res.status(400).json({
        message: "Product ID is required",
      });
    }

    const result = await earnPointsFromProduct(
      req.user.userId,
      coffeeShopId,
      customerId,
      productId
    );

    return res.status(201).json({
      message: "Points earned successfully",
      transaction: result.transaction,
      customer: result.customer,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "CUSTOMER_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    if (
      error instanceof Error &&
      error.message === "PRODUCT_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NO_POINTS_REWARD"
    ) {
      return res.status(400).json({
        message: "This product has no points reward",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to create transactions",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function getCustomerHistory(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const {
      coffeeShopId,
      customerId,
    } = req.params;

    if (!coffeeShopId || !customerId) {
      return res.status(400).json({
        message:
          "Coffee shop ID and customer ID are required",
      });
    }

    const transactions =
      await getCustomerTransactions(
        req.user.userId,
        coffeeShopId,
        customerId
      );

    return res.status(200).json({
      transactions,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "CUSTOMER_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to view transactions",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function redeem(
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

    const {
      customerId,
      points,
      note,
    } = req.body;

    if (!coffeeShopId) {
      return res.status(400).json({
        message: "Coffee shop ID is required",
      });
    }

    if (!customerId) {
      return res.status(400).json({
        message: "Customer ID is required",
      });
    }

    const numericPoints = Number(points);

    if (
      !Number.isInteger(numericPoints) ||
      numericPoints <= 0
    ) {
      return res.status(400).json({
        message: "Points must be a positive integer",
      });
    }

    const result = await redeemPoints(
      req.user.userId,
      coffeeShopId,
      customerId,
      numericPoints,
      note
    );

    return res.status(201).json({
      message: "Points redeemed successfully",
      transaction: result.transaction,
      customer: result.customer,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "CUSTOMER_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    if (
      error instanceof Error &&
      error.message === "INSUFFICIENT_POINTS"
    ) {
      return res.status(400).json({
        message: "Customer does not have enough points",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to redeem points",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function getCoffeeShopHistory(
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

    const transactions =
      await getCoffeeShopTransactions(
        req.user.userId,
        coffeeShopId
      );

    return res.status(200).json({
      transactions,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to view transactions",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}