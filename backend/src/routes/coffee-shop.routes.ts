import { Router } from "express";
import {
  create,
  getMine,
} from "../controllers/coffee-shop.controller.js";
import { authenticateToken } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/my", authenticateToken, getMine);
router.post("/", authenticateToken, create);

export default router;