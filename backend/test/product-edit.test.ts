/**
 * Product edit, archived list and restore: OWNER and MANAGER only, the role is
 * checked before any image upload, and a replaced image is cleaned up.
 */
import "./setup-env";

import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";

import { buildProductRouter } from "../src/routes/product.routes.js";
import type { ImageStorage, ProductChanges, ProductStore } from "../src/services/product.service.js";
import { call, fakeShopRole, startServer } from "./helpers.js";

interface Row extends ProductChanges {
  id: string;
  coffeeShopId: string;
  isActive: boolean;
  imagePublicId: string;
}

let rows: Row[] = [];
let uploads: string[] = [];
let removed: string[] = [];
let failNextUpdate = false;

const store: ProductStore = {
  async list(coffeeShopId, isActive) {
    return rows.filter((row) => row.coffeeShopId === coffeeShopId && row.isActive === isActive);
  },
  async findImage(coffeeShopId, productId) {
    const row = rows.find((item) => item.id === productId && item.coffeeShopId === coffeeShopId);
    return row ? { imagePublicId: row.imagePublicId } : null;
  },
  async update(productId, data) {
    if (failNextUpdate) {
      failNextUpdate = false;
      throw new Error("database down");
    }
    const row = rows.find((item) => item.id === productId)!;
    Object.assign(row, data);
    return row;
  },
};

const images: ImageStorage = {
  async upload() {
    const id = `no9ta/products/new-${uploads.length + 1}`;
    uploads.push(id);
    return { public_id: id, secure_url: `https://res.cloudinary.com/x/${id}.png` };
  },
  async remove(publicId) {
    removed.push(publicId);
  },
};

let server: Awaited<ReturnType<typeof startServer>>;

before(async () => {
  server = await startServer("/api/coffee-shops", buildProductRouter(fakeShopRole, { store, images }));
});
after(() => server.close());
beforeEach(() => {
  rows = [
    { id: "p1", coffeeShopId: "shop-1", name: "Latte", price: 28, pointsReward: 12, isActive: true, imagePublicId: "no9ta/products/old" },
    { id: "p2", coffeeShopId: "shop-1", name: "Mocha", price: 30, pointsReward: 10, isActive: false, imagePublicId: "no9ta/products/mocha" },
  ];
  uploads = [];
  removed = [];
  failNextUpdate = false;
});

const PNG = new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });

function editForm(fields: Record<string, string>, withImage = true) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  if (withImage) form.append("image", PNG, "latte.png");
  return form;
}

const patch = (user: string, options: { body?: unknown; form?: FormData }, id = "p1") =>
  call(server.baseUrl, "PATCH", `/api/coffee-shops/shop-1/products/${id}`, { user, ...options });

describe("PATCH /products/:id (edit)", () => {
  it("lets OWNER and MANAGER edit name, description, price and points", async () => {
    for (const user of ["owner", "manager"]) {
      const { status, json } = await patch(user, {
        body: { name: `Latte ${user}`, description: "Lait d'avoine", price: 32.5, pointsReward: 15 },
      });
      assert.equal(status, 200, user);
      assert.equal(json?.product.name, `Latte ${user}`);
      assert.equal(json?.product.pointsReward, 15);
    }
    assert.deepEqual(uploads, []);
  });

  it("replaces the image when one is sent, then deletes the old one", async () => {
    const { status, json } = await patch("manager", { form: editForm({ name: "Latte XL", price: "35" }) });
    assert.equal(status, 200);
    assert.equal(json?.product.imagePublicId, "no9ta/products/new-1");
    assert.deepEqual(removed, ["no9ta/products/old"]);
  });

  it("deletes the new image if the database update fails", async () => {
    failNextUpdate = true;
    const { status } = await patch("owner", { form: editForm({ name: "Latte XL" }) });
    assert.equal(status, 500);
    assert.deepEqual(removed, ["no9ta/products/new-1"]);
    assert.equal(rows[0]!.imagePublicId, "no9ta/products/old");
  });

  it("refuses STAFF with 403 before anything is uploaded", async () => {
    const { status } = await patch("staff", { form: editForm({ name: "Hack" }) });
    assert.equal(status, 403);
    assert.deepEqual(uploads, []);
    assert.equal(rows[0]!.name, "Latte");
  });

  it("applies the creation rules (price > 0, points <= 1000, name not empty)", async () => {
    assert.equal((await patch("owner", { body: { price: 0 } })).status, 400);
    assert.equal((await patch("owner", { body: { pointsReward: 1001 } })).status, 400);
    assert.equal((await patch("owner", { body: { name: "  " } })).status, 400);
  });

  it("answers 404 for a product of another coffee shop", async () => {
    rows.push({ id: "p9", coffeeShopId: "shop-2", name: "X", isActive: true, imagePublicId: "x" });
    assert.equal((await patch("owner", { body: { name: "Y" } }, "p9")).status, 404);
  });
});

describe("archived products and restore", () => {
  const archived = (user?: string) =>
    call(server.baseUrl, "GET", "/api/coffee-shops/shop-1/products/archived", { user });

  it("lists archived products for OWNER and MANAGER only", async () => {
    const manager = await archived("manager");
    assert.equal(manager.status, 200);
    assert.deepEqual((manager.json?.products as Row[]).map((p) => p.id), ["p2"]);

    assert.equal((await archived("staff")).status, 403);
    assert.equal((await archived("stranger")).status, 403);
    assert.equal((await archived()).status, 401);
  });

  it("restores a product (isActive=true) for MANAGER, not for STAFF", async () => {
    assert.equal((await patch("staff", { body: { isActive: true } }, "p2")).status, 403);
    assert.equal(rows[1]!.isActive, false);

    const { status } = await patch("manager", { body: { isActive: true } }, "p2");
    assert.equal(status, 200);
    assert.equal(rows[1]!.isActive, true);

    const active = await call(server.baseUrl, "GET", "/api/coffee-shops/shop-1/products");
    assert.deepEqual((active.json?.products as Row[]).map((p) => p.id).sort(), ["p1", "p2"]);
  });
});
