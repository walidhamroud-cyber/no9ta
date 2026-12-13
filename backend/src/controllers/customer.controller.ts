import type { NextFunction, Request, Response } from "express";

import {
  createCustomer,
  getCustomers,
  updateCustomer,
  type CustomerStore,
} from "../services/customer.service.js";
import { customerSearchQuerySchema } from "../validation/schemas.js";

/** Turns the service errors into HTTP answers; anything else goes to the error handler. */
function handleCustomerError(error: unknown, res: Response, next: NextFunction) {
  const code = error instanceof Error ? error.message : "";

  if (code === "CUSTOMER_ALREADY_EXISTS") {
    return res.status(409).json({ message: "Customer already exists in this coffee shop" });
  }

  if (code === "INVALID_PHONE") {
    return res.status(400).json({ message: "Invalid phone number" });
  }

  if (code === "CUSTOMER_NOT_FOUND") {
    return res.status(404).json({ message: "Customer not found" });
  }

  next(error);
}

// The member's role is checked by requireShopRole before these handlers run.

export function createCustomerHandler(store: CustomerStore) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customer = await createCustomer(store, String(req.params.coffeeShopId), req.body);

      return res.status(201).json({
        message: "Customer created successfully",
        customer,
      });
    } catch (error) {
      handleCustomerError(error, res, next);
    }
  };
}

/** GET .../customers (all) or GET .../customers?search=1222 (at most 8 matches). */
export function listCustomersHandler(store: CustomerStore) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const query = customerSearchQuerySchema.safeParse(req.query);

    if (!query.success) {
      return res.status(400).json({ message: query.error.issues[0]?.message ?? "Invalid search" });
    }

    try {
      const customers = await getCustomers(
        store,
        String(req.params.coffeeShopId),
        query.data.search,
        query.data.limit
      );

      return res.status(200).json({ customers });
    } catch (error) {
      next(error);
    }
  };
}

export function updateCustomerHandler(store: CustomerStore) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customer = await updateCustomer(
        store,
        String(req.params.coffeeShopId),
        String(req.params.customerId),
        req.body
      );

      return res.status(200).json({
        message: "Customer updated successfully",
        customer,
      });
    } catch (error) {
      handleCustomerError(error, res, next);
    }
  };
}
