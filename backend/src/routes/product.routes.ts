import { Router } from "express";

import {
  create,
  getByCoffeeShop,
  update,
} from "../controllers/product.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";

import {
  requireShopRole,
  type FindShopRole,
} from "../middlewares/shop-role.middleware.js";

import { uploadProductImage } from "../middlewares/upload.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import { findShopRoleInDb } from "../services/membership.service.js";
import {
  createProductSchema,
  updateProductSchema,
} from "../validation/schemas.js";

/**
 * The role lookup is injectable so tests can run the real middleware chain
 * without a database.
 */
export function buildProductRouter(findShopRole: FindShopRole = findShopRoleInDb) {
  const router = Router();

  router.post(
    "/:coffeeShopId/products",
    authenticateToken,
    // Permissions first: a STAFF member is refused before the image is
    // read, validated or uploaded to Cloudinary.
    requireShopRole(
      ["OWNER", "MANAGER"],
      "You don't have permission to add products",
      findShopRole
    ),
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
    requireShopRole(
      ["OWNER", "MANAGER"],
      "You don't have permission to update products",
      findShopRole
    ),
    validateBody(updateProductSchema),
    update
  );

  return router;
}

export default buildProductRouter();
