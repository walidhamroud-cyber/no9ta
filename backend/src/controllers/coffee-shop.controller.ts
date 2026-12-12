import type { Response } from "express";
import type { AuthRequest } from "../middlewares/auth.middleware.js";
import {
  createCoffeeShop,
  getMyCoffeeShops,
} from "../services/coffee-shop.service.js";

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

    const { name, phone, address } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Coffee shop name is required",
      });
    }

    const coffeeShop = await createCoffeeShop(
      req.user.userId,
      {
        name,
        phone,
        address,
      }
    );

    return res.status(201).json({
      message: "Coffee shop created successfully",
      coffeeShop,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function getMine(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const coffeeShops = await getMyCoffeeShops(
      req.user.userId
    );

    return res.status(200).json({
      coffeeShops,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}