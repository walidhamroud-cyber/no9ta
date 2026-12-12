import { Router } from "express";

import {
  earn,
  redeem,
  getCustomerHistory,
  getCoffeeShopHistory,
} from "../controllers/point-transaction.controller.js";

import {
  authenticateToken,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.post(
  "/:coffeeShopId/transactions/earn",
  authenticateToken,
  earn
);
router.get(
  "/:coffeeShopId/customers/:customerId/transactions",
  authenticateToken,
  getCustomerHistory
);
router.post(
  "/:coffeeShopId/transactions/redeem",
  authenticateToken,
  redeem
);
router.get(
  "/:coffeeShopId/transactions",
  authenticateToken,
  getCoffeeShopHistory
);

export default router;