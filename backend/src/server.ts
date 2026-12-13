import { env } from "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { prisma } from "./config/prisma.js";
import { apiLimiter } from "./middlewares/rate-limit.middleware.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middlewares/error.middleware.js";
import { buildAuthRouter } from "./routes/auth.routes.js";
import { sendPasswordResetEmail } from "./services/mail.service.js";
import { prismaPasswordResetStore } from "./services/password-reset.store.js";
import coffeeShopRoutes from "./routes/coffee-shop.routes.js";
import productRoutes from "./routes/product.routes.js";
import customerRoutes from "./routes/customer.routes.js";
import pointTransactionRoutes from "./routes/point-transaction.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import memberRoutes from "./routes/member.routes.js";

const app = express();

app.disable("x-powered-by");

if (env.trustProxy > 0) {
  app.set("trust proxy", env.trustProxy);
}

app.use(helmet());

// In development the Angular dev server may run on any local port (4200, 20617, ...).
const LOCAL_DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header (curl, mobile apps, server-side rendering)
      // are allowed; browsers are restricted to the configured origins.
      if (
        !origin ||
        env.corsOrigins.includes(origin) ||
        (!env.isProduction && LOCAL_DEV_ORIGIN.test(origin))
      ) {
        return callback(null, true);
      }
      callback(new Error("CORS_NOT_ALLOWED"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  })
);

app.use(express.json({ limit: "100kb" }));

app.get("/", (_req, res) => {
  res.json({
    message: "No9ta API is running 🚀",
  });
});

/**
 * Health check (Railway healthcheckPath = /api/health): 200 when the API and
 * the database answer, 503 otherwise. Registered before the API rate limit.
 */
async function health(_req: express.Request, res: express.Response) {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error(error);

    res.status(503).json({
      status: "error",
      database: "disconnected",
    });
  }
}

app.get("/health", health);
app.get("/api/health", health);

app.use("/api", apiLimiter);

app.use(
  "/api/auth",
  buildAuthRouter({
    store: prismaPasswordResetStore,
    sendEmail: sendPasswordResetEmail,
    appUrl: env.appUrl,
  })
);

app.use("/api/coffee-shops", coffeeShopRoutes);

app.use("/api/coffee-shops", productRoutes);

app.use(
  "/api/coffee-shops",
  customerRoutes
);

app.use(
  "/api/coffee-shops",
  pointTransactionRoutes
);

app.use(
  "/api/coffee-shops",
  dashboardRoutes
);

app.use(
  "/api/coffee-shops",
  memberRoutes
);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`No9ta API running on port ${env.port}`);
});