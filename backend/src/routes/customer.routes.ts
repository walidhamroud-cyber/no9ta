import { Router } from "express";

import {
  create,
  getByCoffeeShop,
} from "../controllers/customer.controller.js";

import {
  authenticateToken,
} from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import { createCustomerSchema } from "../validation/schemas.js";

const router = Router();

router.post(
  "/:coffeeShopId/customers",
  authenticateToken,
  validateBody(createCustomerSchema),
  create
);
router.get(
  "/:coffeeShopId/customers",
  authenticateToken,
  getByCoffeeShop
);

export default router;