import { Router } from "express";
import {
  register,
  login,
  me,
} from "../controllers/auth.controller.js";
import {
  forgotPasswordHandler,
  resetPasswordHandler,
  type PasswordResetDeps,
} from "../controllers/password-reset.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import {
  loginLimiter,
  passwordResetLimiter,
  registerLimiter,
  resetPasswordLimiter,
} from "../middlewares/rate-limit.middleware.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "../validation/schemas.js";

/** The reset store and mailer are injectable so tests run without database or SMTP. */
export function buildAuthRouter(resetDeps: PasswordResetDeps) {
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

  router.post(
    "/forgot-password",
    passwordResetLimiter,
    validateBody(forgotPasswordSchema),
    forgotPasswordHandler(resetDeps)
  );
  router.post(
    "/reset-password",
    resetPasswordLimiter,
    validateBody(resetPasswordSchema),
    resetPasswordHandler(resetDeps)
  );

  return router;
}
