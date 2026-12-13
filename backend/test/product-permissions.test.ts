/**
 * POST /api/coffee-shops/:id/products must check the member's role BEFORE the
 * image is read, validated or uploaded to Cloudinary.
 *
 * The real product router runs here with a fake role lookup (no database).
 * The proof of ordering: an invalid file (text/plain) gets 403 for a STAFF
 * member, while an OWNER gets multer's 400 for the same file, so the upload
 * middleware is only reached after the permission check.
 */
import "./setup-env";

import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import express from "express";
import jwt from "jsonwebtoken";

import { errorHandler } from "../src/middlewares/error.middleware.js";
import { buildProductRouter } from "../src/routes/product.routes.js";

type Role = "OWNER" | "MANAGER" | "STAFF";

const roles: Record<string, Role> = {
  owner: "OWNER",
  manager: "MANAGER",
  staff: "STAFF",
};
const lookups: string[] = [];

const app = express();
app.use(
  "/api/coffee-shops",
  buildProductRouter(async (userId, coffeeShopId) => {
    lookups.push(`${userId}@${coffeeShopId}`);
    return roles[userId] ?? null;
  })
);
app.use(errorHandler);

let baseUrl = "";
let server: ReturnType<typeof app.listen>;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

function tokenFor(userId: string) {
  return jwt.sign({ userId, role: "USER" }, process.env.JWT_SECRET!, { expiresIn: "5m" });
}

function postProduct(userId: string | null, file: Blob, filename: string) {
  const form = new FormData();
  form.append("name", "Latte");
  form.append("price", "28");
  form.append("pointsReward", "12");
  form.append("image", file, filename);

  return fetch(`${baseUrl}/api/coffee-shops/shop-1/products`, {
    method: "POST",
    headers: userId ? { Authorization: `Bearer ${tokenFor(userId)}` } : {},
    body: form,
  });
}

const notAnImage = new Blob(["not an image"], { type: "text/plain" });
// 1x1 transparent PNG
const png = new Blob(
  [Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64")],
  { type: "image/png" }
);

describe("POST /api/coffee-shops/:id/products permissions", () => {
  it("refuses a STAFF member with 403, even with a valid image", async () => {
    const res = await postProduct("staff", png, "latte.png");
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { message: "You don't have permission to add products" });
  });

  it("checks permissions before validating the file (STAFF + invalid file -> 403, not 400)", async () => {
    const res = await postProduct("staff", notAnImage, "notes.txt");
    assert.equal(res.status, 403);
  });

  it("refuses a user who is not a member of the shop with 403", async () => {
    const res = await postProduct("stranger", png, "latte.png");
    assert.equal(res.status, 403);
  });

  it("lets OWNER and MANAGER through to the upload validation", async () => {
    for (const userId of ["owner", "manager"]) {
      const res = await postProduct(userId, notAnImage, "notes.txt");
      assert.equal(res.status, 400, userId);
      assert.deepEqual(await res.json(), { message: "Only JPEG, PNG and WEBP images are allowed" });
    }
  });

  it("requires authentication before anything else", async () => {
    const before = lookups.length;
    const res = await postProduct(null, png, "latte.png");
    assert.equal(res.status, 401);
    assert.equal(lookups.length, before, "no role lookup without a token");
  });
});
