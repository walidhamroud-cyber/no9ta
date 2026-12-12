import { Router } from "express";

import {
  create,
  getByCoffeeShop,
  update,
} from "../controllers/product.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";

import { uploadProductImage } from "../middlewares/upload.middleware.js";

const router = Router();

router.post(
  "/:coffeeShopId/products",
  authenticateToken,
  uploadProductImage.single("image"),
  create
);
router.get(
  "/:coffeeShopId/products",
  getByCoffeeShop
);
router.patch(
  "/:coffeeShopId/products/:productId",
  authenticateToken,
  update
);
export default router;