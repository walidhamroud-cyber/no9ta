import { Router } from "express";

import {
  createCustomerHandler,
  listCustomersHandler,
  updateCustomerHandler,
} from "../controllers/customer.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";
import {
  requireShopRole,
  type FindShopRole,
} from "../middlewares/shop-role.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { prismaCustomerStore, type CustomerStore } from "../services/customer.service.js";
import { findShopRoleInDb } from "../services/membership.service.js";
import {
  createCustomerSchema,
  updateCustomerSchema,
} from "../validation/schemas.js";

const ANY_MEMBER = ["OWNER", "MANAGER", "STAFF"] as const;

/** Role lookup and storage are injectable so tests run without a database. */
export function buildCustomerRouter(
  findShopRole: FindShopRole = findShopRoleInDb,
  store: CustomerStore = prismaCustomerStore
) {
  const router = Router();

  router.post(
    "/:coffeeShopId/customers",
    authenticateToken,
    requireShopRole(ANY_MEMBER, "You don't have permission to add customers", findShopRole),
    validateBody(createCustomerSchema),
    createCustomerHandler(store)
  );
  router.get(
    "/:coffeeShopId/customers",
    authenticateToken,
    requireShopRole(ANY_MEMBER, "You don't have permission to view customers", findShopRole),
    listCustomersHandler(store)
  );
  router.patch(
    "/:coffeeShopId/customers/:customerId",
    authenticateToken,
    requireShopRole(ANY_MEMBER, "You don't have permission to update customers", findShopRole),
    validateBody(updateCustomerSchema),
    updateCustomerHandler(store)
  );

  return router;
}

export default buildCustomerRouter();
