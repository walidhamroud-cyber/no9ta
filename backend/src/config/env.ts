import "dotenv/config";

/**
 * Centralised environment configuration.
 * The server refuses to start if a required variable is missing,
 * so misconfigurations are caught at deploy time instead of at the first request.
 */
const required = [
  "DATABASE_HOST",
  "DATABASE_USER",
  "DATABASE_NAME",
  "JWT_SECRET",
] as const;

const missing = required.filter((key) => !process.env[key]);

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

export const env = {
  isProduction,
  port: Number(process.env.PORT ?? 3000),
  /** Comma-separated list of allowed browser origins, e.g. "https://app.no9ta.ma,https://no9ta.ma" */
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:4200")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  /** Number of reverse proxies in front of the API (needed for correct client IPs in rate limiting). */
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
};
