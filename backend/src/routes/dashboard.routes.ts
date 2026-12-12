import { Router } from "express";

import {
  getStats,
} from "../controllers/dashboard.controller.js";

import {
  authenticateToken,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.get(
  "/:coffeeShopId/dashboard/stats",
  authenticateToken,
  getStats
);

export default router;