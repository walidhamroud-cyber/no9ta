import { rateLimit } from "express-rate-limit";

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

/** Limits account creation spam: 5 accounts per IP per hour. */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many accounts created from this IP, please try again later",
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
