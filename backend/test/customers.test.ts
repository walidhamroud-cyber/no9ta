/**
 * Customer search (cashier) and customer edit, through the real router with
 * an in-memory store: search matching, the 8-result cap, duplicate phones on
 * edit, and role checks.
 */
import "./setup-env";

import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";

import { buildCustomerRouter } from "../src/routes/customer.routes.js";
import {
  parseCustomerSearch,
  type CustomerRecord,
  type CustomerStore,
} from "../src/services/customer.service.js";
import { call, fakeShopRole, startServer } from "./helpers.js";

let rows: (CustomerRecord & { coffeeShopId: string })[] = [];

function seed() {
  const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, n));
  rows = [
    { id: "c1", coffeeShopId: "shop-1", name: "Amina Benali", phone: "+212600111222", pointsBalance: 168, createdAt: at(1) },
    { id: "c2", coffeeShopId: "shop-1", name: "Youssef Alaoui", phone: "+212600333444", pointsBalance: 84, createdAt: at(2) },
    { id: "c3", coffeeShopId: "shop-1", name: null, phone: "+212712341222", pointsBalance: 0, createdAt: at(3) },
    // Legacy row stored before normalisation.
    { id: "c4", coffeeShopId: "shop-1", name: "Sarah", phone: "0655667788", pointsBalance: 5, createdAt: at(4) },
    { id: "other", coffeeShopId: "shop-2", name: "Amina Autre", phone: "+212611111222", pointsBalance: 1, createdAt: at(5) },
  ];
  for (let i = 0; i < 12; i += 1) {
    rows.push({
      id: `bulk-${i}`,
      coffeeShopId: "shop-1",
      name: `Client Test ${i}`,
      phone: `+21269900${String(i).padStart(4, "0")}`,
      pointsBalance: 0,
      createdAt: at(10 + i),
    });
  }
}

const strip = ({ coffeeShopId: _shop, ...customer }: CustomerRecord & { coffeeShopId: string }) => customer;

const store: CustomerStore = {
  async list(coffeeShopId) {
    return rows.filter((row) => row.coffeeShopId === coffeeShopId).map(strip);
  },
  async search(coffeeShopId, search, limit) {
    const name = search.name.toLowerCase();
    return rows
      .filter((row) => row.coffeeShopId === coffeeShopId)
      .filter(
        (row) =>
          (row.name ?? "").toLowerCase().includes(name) ||
          (search.phoneDigits !== null && row.phone.includes(search.phoneDigits))
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map(strip);
  },
  async findById(coffeeShopId, customerId) {
    const row = rows.find((item) => item.id === customerId && item.coffeeShopId === coffeeShopId);
    return row ? strip(row) : null;
  },
  async listPhones(coffeeShopId) {
    return rows.filter((row) => row.coffeeShopId === coffeeShopId).map(({ id, phone }) => ({ id, phone }));
  },
  async create(coffeeShopId, data) {
    const row = { id: `new-${rows.length}`, coffeeShopId, pointsBalance: 0, createdAt: new Date(), ...data };
    rows.push(row);
    return strip(row);
  },
  async update(customerId, data) {
    const row = rows.find((item) => item.id === customerId)!;
    Object.assign(row, data);
    return strip(row);
  },
};

let server: Awaited<ReturnType<typeof startServer>>;

before(async () => {
  server = await startServer("/api/coffee-shops", buildCustomerRouter(fakeShopRole, store));
});
after(() => server.close());
beforeEach(seed);

const search = (term: string, user = "staff") =>
  call(server.baseUrl, "GET", `/api/coffee-shops/shop-1/customers?search=${encodeURIComponent(term)}`, { user });

const ids = (json: Record<string, any> | null) => (json?.customers as { id: string }[]).map((c) => c.id);

describe("parseCustomerSearch", () => {
  it("keeps the digits of the phone and drops a leading 0 or 00", () => {
    assert.deepEqual(parseCustomerSearch("1222"), { name: "1222", phoneDigits: "1222" });
    assert.equal(parseCustomerSearch("06 11").phoneDigits, "611");
    assert.equal(parseCustomerSearch("00212 6").phoneDigits, "2126");
    assert.equal(parseCustomerSearch("+212 600").phoneDigits, "212600");
  });

  it("searches only the name when there are fewer than 2 digits", () => {
    assert.deepEqual(parseCustomerSearch("  amina   ben "), { name: "amina ben", phoneDigits: null });
    assert.equal(parseCustomerSearch("0").phoneDigits, null);
  });
});

describe("GET /customers?search=", () => {
  it("finds customers by the last 4 digits of the phone", async () => {
    const { status, json } = await search("1222");
    assert.equal(status, 200);
    assert.deepEqual(ids(json).sort(), ["c1", "c3"]);
  });

  it("finds customers by part of the name, case-insensitively", async () => {
    const { json } = await search("ALAOUI");
    assert.deepEqual(ids(json), ["c2"]);
  });

  it("accepts the local form of the number (06...)", async () => {
    const { json } = await search("0600 333");
    assert.deepEqual(ids(json), ["c2"]);
  });

  it("returns at most 8 results, most recent first", async () => {
    const { json } = await search("Client Test");
    assert.equal(ids(json).length, 8);
    assert.equal(ids(json)[0], "bulk-11");
  });

  it("never returns customers of another coffee shop", async () => {
    const { json } = await search("Amina");
    assert.deepEqual(ids(json), ["c1"]);
  });

  it("returns nothing for an empty search, and everything without the parameter", async () => {
    assert.deepEqual(ids((await search("   ")).json), []);
    const all = await call(server.baseUrl, "GET", "/api/coffee-shops/shop-1/customers", { user: "staff" });
    assert.equal(ids(all.json).length, 16);
  });

  it("is refused to non-members (403) and without token (401)", async () => {
    assert.equal((await search("1222", "stranger")).status, 403);
    const anonymous = await call(server.baseUrl, "GET", "/api/coffee-shops/shop-1/customers?search=1222");
    assert.equal(anonymous.status, 401);
    const otherShop = await call(server.baseUrl, "GET", "/api/coffee-shops/shop-2/customers?search=1222", { user: "owner" });
    assert.equal(otherShop.status, 403);
  });
});

describe("PATCH /customers/:id", () => {
  const patch = (id: string, body: unknown, user = "staff") =>
    call(server.baseUrl, "PATCH", `/api/coffee-shops/shop-1/customers/${id}`, { user, body });

  it("lets OWNER, MANAGER and STAFF edit name and phone (normalised)", async () => {
    for (const user of ["owner", "manager", "staff"]) {
      const { status, json } = await patch("c2", { name: ` Youssef ${user} `, phone: "07 00 00 00 01" }, user);
      assert.equal(status, 200, user);
      assert.equal(json?.customer.name, `Youssef ${user}`);
      assert.equal(json?.customer.phone, "+212700000001");
    }
  });

  it("refuses a phone already used by another customer (409)", async () => {
    const { status, json } = await patch("c2", { phone: "0600111222" });
    assert.equal(status, 409);
    assert.equal(json?.message, "Customer already exists in this coffee shop");
    assert.equal(rows.find((row) => row.id === "c2")?.phone, "+212600333444");
  });

  it("detects a duplicate against a legacy, non-normalised phone", async () => {
    const { status } = await patch("c1", { phone: "+212 655 667 788" });
    assert.equal(status, 409);
  });

  it("accepts the customer's own phone, written differently", async () => {
    const { status } = await patch("c1", { phone: "06 00 11 12 22", name: "Amina B." });
    assert.equal(status, 200);
  });

  it("applies the creation rules: Moroccan mobile, 80 characters max", async () => {
    assert.equal((await patch("c1", { phone: "0522000000" })).status, 400);
    assert.equal((await patch("c1", { name: "x".repeat(81) })).status, 400);
    assert.equal((await patch("c1", {})).status, 400);
  });

  it("clears the name with an empty string", async () => {
    const { json } = await patch("c1", { name: "   " });
    assert.equal(json?.customer.name, null);
  });

  it("answers 404 for a customer of another coffee shop", async () => {
    assert.equal((await patch("other", { name: "x" })).status, 404);
  });

  it("is refused to non-members", async () => {
    assert.equal((await patch("c1", { name: "x" }, "stranger")).status, 403);
  });
});
