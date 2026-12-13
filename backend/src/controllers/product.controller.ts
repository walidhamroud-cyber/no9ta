import type { NextFunction, Request, Response } from "express";

import type { AuthRequest } from "../middlewares/auth.middleware.js";

import {
  createProduct,
  getProductsByCoffeeShop,
  updateProduct,
  type ImageStorage,
  type ProductStore,
} from "../services/product.service.js";

import {
  uploadProductImage,
  deleteCloudinaryImage,
} from "../services/cloudinary.service.js";

export async function create(
  req: AuthRequest,
  res: Response
) {
  let uploadedPublicId: string | null = null;

  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { coffeeShopId } = req.params;

    const {
      name,
      description,
      price,
      pointsReward,
    } = req.body;

    if (!coffeeShopId) {
      return res.status(400).json({
        message: "Coffee shop ID is required",
      });
    }

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Product name is required",
      });
    }

    const numericPrice = Number(price);

    if (
      !Number.isFinite(numericPrice) ||
      numericPrice <= 0
    ) {
      return res.status(400).json({
        message: "Price must be greater than 0",
      });
    }

    const numericPoints = Number(pointsReward ?? 0);

    if (
      !Number.isInteger(numericPoints) ||
      numericPoints < 0
    ) {
      return res.status(400).json({
        message:
          "Points reward must be a positive integer or 0",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Product image is required",
      });
    }

    // Upload image to Cloudinary
    const uploadResult = await uploadProductImage(
      req.file.buffer
    );

    uploadedPublicId = uploadResult.public_id;

    // Save product in MySQL
    const product = await createProduct(
      req.user.userId,
      coffeeShopId,
      {
        name,
        description,
        price: numericPrice,
        imageUrl: uploadResult.secure_url,
        imagePublicId: uploadResult.public_id,
        pointsReward: numericPoints,
      }
    );

    return res.status(201).json({
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    // Ila Cloudinary upload daz walakin DB create fchel,
    // nms7o tswira bach ma tb9ach orphaned.
    if (uploadedPublicId) {
      try {
        await deleteCloudinaryImage(uploadedPublicId);
      } catch (cleanupError) {
        console.error(
          "Cloudinary cleanup failed:",
          cleanupError
        );
      }
    }

    if (
      error instanceof Error &&
      (
        error.message === "NOT_MEMBER" ||
        error.message === "FORBIDDEN"
      )
    ) {
      return res.status(403).json({
        message:
          "You don't have permission to add products",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
/** GET .../products (active) or .../products/archived. */
export function listProductsHandler(store: ProductStore, archived: boolean) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const products = await getProductsByCoffeeShop(store, String(req.params.coffeeShopId), archived);
      return res.status(200).json({ products });
    } catch (error) {
      next(error);
    }
  };
}

/** PATCH .../products/:productId, JSON or multipart (optional "image" file). Role checked by the route. */
export function updateProductHandler(deps: { store: ProductStore; images: ImageStorage }) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const product = await updateProduct(
        deps,
        String(req.params.coffeeShopId),
        String(req.params.productId),
        req.body,
        req.file?.buffer
      );

      return res.status(200).json({
        message: "Product updated successfully",
        product,
      });
    } catch (error) {
      if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") {
        return res.status(404).json({ message: "Product not found" });
      }

      next(error);
    }
  };
}
