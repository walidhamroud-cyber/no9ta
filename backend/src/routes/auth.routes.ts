import { Router } from "express";
import {
  register,
  login,
  me,
} from "../controllers/auth.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import {
  loginLimiter,
  registerLimiter,
} from "../middlewares/rate-limit.middleware.js";
import {
  loginSchema,
  registerSchema,
} from "../validation/schemas.js";

const router = Router();

router.post(
  "/register",
  registerLimiter,
  validateBody(registerSchema),
  register
);
router.post(
  "/login",
  loginLimiter,
  validateBody(loginSchema),
  login
);
router.get("/me", authenticateToken, me);

export default router;