import { Router } from "express";

import {
  create,
  listProductsHandler,
  updateProductHandler,
} from "../controllers/product.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";

import {
  requireShopRole,
  type FindShopRole,
} from "../middlewares/shop-role.middleware.js";

import { uploadProductImage } from "../middlewares/upload.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import {
  deleteCloudinaryImage,
  uploadProductImage as uploadToCloudinary,
} from "../services/cloudinary.service.js";
import { findShopRoleInDb } from "../services/membership.service.js";
import {
  prismaProductStore,
  type ImageStorage,
  type ProductStore,
} from "../services/product.service.js";
import {
  createProductSchema,
  updateProductSchema,
} from "../validation/schemas.js";

/**
 * The role lookup is injectable so tests can run the real middleware chain
 * without a database.
 */
const cloudinaryImages: ImageStorage = {
  upload: uploadToCloudinary,
  remove: deleteCloudinaryImage,
};

export function buildProductRouter(
  findShopRole: FindShopRole = findShopRoleInDb,
  deps: { store: ProductStore; images: ImageStorage } = {
    store: prismaProductStore,
    images: cloudinaryImages,
  }
) {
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
    listProductsHandler(deps.store, false)
  );
  router.get(
    "/:coffeeShopId/products/archived",
    authenticateToken,
    requireShopRole(
      ["OWNER", "MANAGER"],
      "You don't have permission to view archived products",
      findShopRole
    ),
    listProductsHandler(deps.store, true)
  );
  // Edit, archive (isActive=false) and restore (isActive=true). JSON, or
  // multipart when a new image is sent; the role is checked before the upload.
  router.patch(
    "/:coffeeShopId/products/:productId",
    authenticateToken,
    requireShopRole(
      ["OWNER", "MANAGER"],
      "You don't have permission to update products",
      findShopRole
    ),
    uploadProductImage.single("image"),
    validateBody(updateProductSchema),
    updateProductHandler(deps)
  );

  return router;
}

export default buildProductRouter();
