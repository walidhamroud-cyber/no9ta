import "dotenv/config";

import { databaseConfig } from "./database-config.js";

/**
 * Centralised environment configuration.
 * The server refuses to start if a required variable is missing,
 * so misconfigurations are caught at deploy time instead of at the first request.
 */
const database = databaseConfig(process.env);

const missing = [
  ...(database ? [] : ["DATABASE_URL (or DATABASE_HOST, DATABASE_USER, DATABASE_NAME)"]),
  ...(process.env.JWT_SECRET ? [] : ["JWT_SECRET"]),
];

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missing.join(", ")}. ` +
      "Copy backend/.env.example to backend/.env and fill it in."
  );
}

const isProduction = process.env.NODE_ENV === "production";

if (isProduction && (process.env.JWT_SECRET ?? "").length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters in production.");
}

/** Positive integer from the environment, or the fallback when unset. */
function positiveInt(name: string, fallback: number): number {
  const raw = process.env[name];

  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer (got "${raw}").`);
  }

  return value;
}

/** SMTP settings, or null when SMTP_HOST is not set. */
function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim();

  if (!host) {
    return null;
  }

  const port = positiveInt("SMTP_PORT", 587);

  return {
    host,
    port,
    /** true for port 465 (implicit TLS); 587 uses STARTTLS. */
    secure: (process.env.SMTP_SECURE ?? String(port === 465)).trim() === "true",
    user: process.env.SMTP_USER?.trim() || undefined,
    pass: process.env.SMTP_PASS || undefined,
  };
}

const corsOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:4200")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const smtp = smtpConfig();

if (isProduction && !process.env.APP_URL) {
  throw new Error("APP_URL is required in production (used in password reset links).");
}

export const env = {
  isProduction,
  /** Checked above: the server does not start without a database. */
  database: database!,
  /**
   * Accounts that can be created per IP per hour. Strict in production,
   * high elsewhere so local testing is not blocked.
   */
  registerRateLimit: positiveInt("REGISTER_RATE_LIMIT", isProduction ? 5 : 1000),
  port: Number(process.env.PORT ?? 3000),
  /** Comma-separated list of allowed browser origins, e.g. "https://app.no9ta.ma,https://no9ta.ma" */
  corsOrigins,
  /** Public URL of the Angular app, used to build password reset links. */
  appUrl: (process.env.APP_URL ?? corsOrigins[0] ?? "http://localhost:4200").trim(),
  smtp,
  mailFrom: process.env.MAIL_FROM?.trim() || "No9ta <no-reply@no9ta.ma>",
  /** Password reset requests per IP per hour. */
  passwordResetRateLimit: positiveInt("PASSWORD_RESET_RATE_LIMIT", isProduction ? 5 : 100),
  /**
   * Number of reverse proxies in front of the API (needed for correct client IPs
   * in rate limiting). Default 1 in production (Railway), 0 locally.
   */
  trustProxy: Number(process.env.TRUST_PROXY ?? (isProduction ? 1 : 0)),
};
