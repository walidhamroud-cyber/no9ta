import { Router } from "express";

import {
  create,
  getByCoffeeShop,
  update,
} from "../controllers/product.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";

import { uploadProductImage } from "../middlewares/upload.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import {
  createProductSchema,
  updateProductSchema,
} from "../validation/schemas.js";

const router = Router();

router.post(
  "/:coffeeShopId/products",
  authenticateToken,
  uploadProductImage.single("image"),
  validateBody(createProductSchema),
  create
);
router.get(
  "/:coffeeShopId/products",
  getByCoffeeShop
);
router.patch(
  "/:coffeeShopId/products/:productId",
  authenticateToken,
  validateBody(updateProductSchema),
  update
);
export default router;