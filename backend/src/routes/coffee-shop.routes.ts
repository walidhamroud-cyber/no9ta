import { Router } from "express";
import {
  create,
  getMine,
} from "../controllers/coffee-shop.controller.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import { createCoffeeShopSchema } from "../validation/schemas.js";

const router = Router();

router.get("/my", authenticateToken, getMine);
router.post(
  "/",
  authenticateToken,
  validateBody(createCoffeeShopSchema),
  create
);

export default router;