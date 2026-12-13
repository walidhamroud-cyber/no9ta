import { rateLimit } from "express-rate-limit";

import { env } from "../config/env.js";

/**
 * Brute-force protection for login: 10 attempts per IP every 15 minutes.
 * Successful logins are not counted.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many login attempts, please try again in 15 minutes",
  },
});

/**
 * Limits account creation spam: REGISTER_RATE_LIMIT accounts per IP per hour
 * (5 by default in production, 1000 elsewhere).
 */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.registerRateLimit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many accounts created from this IP, please try again later",
  },
});

/**
 * Password reset emails: PASSWORD_RESET_RATE_LIMIT requests per IP per hour
 * (5 by default in production, 100 elsewhere).
 */
export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.passwordResetRateLimit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many password reset requests, please try again later",
  },
});

/** Attempts to use a reset link: limits token guessing. */
export const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many attempts, please try again in 15 minutes",
  },
});

/** General safety net for the whole API. */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many requests, please slow down",
  },
});
