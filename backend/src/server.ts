import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { prisma } from "./config/prisma.js";
import authRoutes from "./routes/auth.routes.js";
import coffeeShopRoutes from "./routes/coffee-shop.routes.js";
import productRoutes from "./routes/product.routes.js";
import customerRoutes from "./routes/customer.routes.js";
import pointTransactionRoutes from "./routes/point-transaction.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import memberRoutes from "./routes/member.routes.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    message: "No9ta API is running 🚀",
  });
});

const PORT = process.env.PORT || 3000;

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "error",
      database: "disconnected",
    });
  }
});

app.use("/api/auth", authRoutes);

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

app.listen(PORT, () => {
  console.log(`No9ta API running on port ${PORT}`);
});