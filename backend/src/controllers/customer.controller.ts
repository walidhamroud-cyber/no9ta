import type { Response } from "express";

import type { AuthRequest } from "../middlewares/auth.middleware.js";

import {
  createCustomer,
  getCustomersByCoffeeShop,
} from "../services/customer.service.js";

export async function create(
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
      name,
      phone,
    } = req.body;

    if (!coffeeShopId) {
      return res.status(400).json({
        message: "Coffee shop ID is required",
      });
    }

    if (!phone || !phone.trim()) {
      return res.status(400).json({
        message: "Customer phone is required",
      });
    }

    const customer = await createCustomer(
      req.user.userId,
      coffeeShopId,
      {
        name,
        phone,
      }
    );

    return res.status(201).json({
      message: "Customer created successfully",
      customer,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "CUSTOMER_ALREADY_EXISTS"
    ) {
      return res.status(409).json({
        message:
          "Customer already exists in this coffee shop",
      });
    }

    if (
      error instanceof Error &&
      error.message === "INVALID_PHONE"
    ) {
      return res.status(400).json({
        message: "Invalid phone number",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to add customers",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function getByCoffeeShop(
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

    const customers = await getCustomersByCoffeeShop(
      req.user.userId,
      coffeeShopId
    );

    return res.status(200).json({
      customers,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to view customers",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}