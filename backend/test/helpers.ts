import type { AddressInfo } from "node:net";

import express, { type Router } from "express";
import jwt from "jsonwebtoken";

import { errorHandler } from "../src/middlewares/error.middleware.js";
import type { ShopRole } from "../src/middlewares/shop-role.middleware.js";

/** Starts an Express app with the given router on a random port. */
export async function startServer(mountPath: string, router: Router) {
  const app = express();
  app.use(express.json());
  app.use(mountPath, router);
  app.use(errorHandler);

  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  return {
    baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export function tokenFor(userId: string) {
  return jwt.sign({ userId, role: "USER" }, process.env.JWT_SECRET!, { expiresIn: "5m" });
}

/** Role lookup: user ids "owner", "manager", "staff" are members of shop "shop-1"; anyone else is not. */
export async function fakeShopRole(userId: string, coffeeShopId: string): Promise<ShopRole | null> {
  const roles: Record<string, ShopRole> = { owner: "OWNER", manager: "MANAGER", staff: "STAFF" };
  return coffeeShopId === "shop-1" ? (roles[userId] ?? null) : null;
}

export async function call(
  baseUrl: string,
  method: string,
  path: string,
  options: { user?: string; body?: unknown; form?: FormData } = {}
) {
  const headers: Record<string, string> = {};

  if (options.user) {
    headers.Authorization = `Bearer ${tokenFor(options.user)}`;
  }

  let body: string | FormData | undefined;

  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  const response = await fetch(`${baseUrl}${path}`, { method, headers, body });
  const json = (await response.json().catch(() => null)) as Record<string, any> | null;

  return { status: response.status, json };
}
