import { Router } from "express";

import {
  create,
  getByCoffeeShop,
} from "../controllers/customer.controller.js";

import {
  authenticateToken,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.post(
  "/:coffeeShopId/customers",
  authenticateToken,
  create
);
router.get(
  "/:coffeeShopId/customers",
  authenticateToken,
  getByCoffeeShop
);

export default router;