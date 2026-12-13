/**
 * Forgot / reset password through the real auth router, with an in-memory
 * store and a fake mailer: same answer for unknown emails, one-hour validity,
 * single use, and only the latest link works.
 */
import "./setup-env";

import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";

import bcrypt from "bcryptjs";

import { FORGOT_PASSWORD_MESSAGE } from "../src/controllers/password-reset.controller.js";
import { buildAuthRouter } from "../src/routes/auth.routes.js";
import {
  RESET_TOKEN_TTL_MS,
  hashResetToken,
  type PasswordResetStore,
} from "../src/services/password-reset.service.js";
import { call, startServer } from "./helpers.js";

interface TokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

const users = [{ id: "u1", email: "owner@no9ta.test", name: "Owner", passwordHash: "old-hash" }];
let tokens: TokenRow[] = [];
let sent: { email: string; link: string }[] = [];
let clock = new Date("2026-06-01T10:00:00Z");
let emailSent: () => void = () => {};

const store: PasswordResetStore = {
  async findUserByEmail(email) {
    const user = users.find((item) => item.email === email);
    return user ? { id: user.id, email: user.email, name: user.name } : null;
  },
  async createToken(userId, tokenHash, expiresAt) {
    tokens = tokens.filter((token) => token.userId !== userId || token.usedAt);
    tokens.push({ id: `t${tokens.length + 1}-${tokenHash.slice(0, 6)}`, userId, tokenHash, expiresAt, usedAt: null });
  },
  async findToken(tokenHash) {
    return tokens.find((token) => token.tokenHash === tokenHash) ?? null;
  },
  async consumeToken(tokenId, userId, passwordHash, now) {
    const token = tokens.find((item) => item.id === tokenId && !item.usedAt);
    if (!token) return false;
    token.usedAt = now;
    users.find((user) => user.id === userId)!.passwordHash = passwordHash;
    return true;
  },
};

let server: Awaited<ReturnType<typeof startServer>>;

before(async () => {
  server = await startServer(
    "/api/auth",
    buildAuthRouter({
      store,
      appUrl: "http://localhost:4200/",
      now: () => clock,
      sendEmail: async (to, link) => {
        sent.push({ email: to.email, link });
        emailSent();
      },
    })
  );
});
after(() => server.close());
beforeEach(() => {
  tokens = [];
  sent = [];
  clock = new Date("2026-06-01T10:00:00Z");
  users[0]!.passwordHash = "old-hash";
});

/** Asks for a link and returns its token (the email is sent after the answer). */
async function requestLink(email = "owner@no9ta.test") {
  const delivered = new Promise<void>((resolve) => (emailSent = resolve));
  const response = await call(server.baseUrl, "POST", "/api/auth/forgot-password", { body: { email } });
  assert.equal(response.status, 200);
  await delivered;
  const link = new URL(sent.at(-1)!.link);
  assert.equal(link.origin + link.pathname, "http://localhost:4200/reinitialiser-mot-de-passe");
  return link.searchParams.get("token")!;
}

const reset = (token: string, password = "nouveau-mdp-123") =>
  call(server.baseUrl, "POST", "/api/auth/reset-password", { body: { token, password } });

describe("POST /auth/forgot-password", () => {
  it("answers the same way for unknown and known emails", async () => {
    const unknown = await call(server.baseUrl, "POST", "/api/auth/forgot-password", {
      body: { email: "nobody@no9ta.test" },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(unknown.status, 200);
    assert.equal(unknown.json?.message, FORGOT_PASSWORD_MESSAGE);
    assert.equal(sent.length, 0);
    assert.equal(tokens.length, 0);

    await requestLink(" Owner@No9ta.test ");
    assert.equal(sent.length, 1);
  });

  it("stores only a hash of the token, valid for one hour", async () => {
    const token = await requestLink();
    assert.equal(tokens.length, 1);
    assert.equal(tokens[0]!.tokenHash, hashResetToken(token));
    assert.notEqual(tokens[0]!.tokenHash, token);
    assert.equal(tokens[0]!.expiresAt.getTime() - clock.getTime(), RESET_TOKEN_TTL_MS);
  });

  it("rejects an invalid email", async () => {
    const response = await call(server.baseUrl, "POST", "/api/auth/forgot-password", { body: { email: "pas-un-email" } });
    assert.equal(response.status, 400);
  });
});

describe("POST /auth/reset-password", () => {
  it("sets the new password with a valid link", async () => {
    const token = await requestLink();
    const response = await reset(token, "nouveau-mdp-123");
    assert.equal(response.status, 200);
    assert.equal(await bcrypt.compare("nouveau-mdp-123", users[0]!.passwordHash), true);
  });

  it("refuses a link that was already used", async () => {
    const token = await requestLink();
    assert.equal((await reset(token)).status, 200);
    users[0]!.passwordHash = "after-first-use";

    const second = await reset(token, "encore-un-autre-mdp");
    assert.equal(second.status, 400);
    assert.equal(second.json?.message, "This reset link has already been used");
    assert.equal(users[0]!.passwordHash, "after-first-use");
  });

  it("refuses an expired link (after one hour)", async () => {
    const token = await requestLink();
    clock = new Date(clock.getTime() + RESET_TOKEN_TTL_MS + 1000);

    const response = await reset(token);
    assert.equal(response.status, 400);
    assert.equal(response.json?.message, "This reset link has expired");
    assert.equal(users[0]!.passwordHash, "old-hash");
  });

  it("still accepts the link just before the hour is over", async () => {
    const token = await requestLink();
    clock = new Date(clock.getTime() + RESET_TOKEN_TTL_MS - 1000);
    assert.equal((await reset(token)).status, 200);
  });

  it("only the latest link works", async () => {
    const first = await requestLink();
    const second = await requestLink();
    assert.equal((await reset(first)).json?.message, "Invalid reset link");
    assert.equal((await reset(second)).status, 200);
  });

  it("refuses an unknown token and a short password", async () => {
    assert.equal((await reset("x".repeat(43))).json?.message, "Invalid reset link");
    const token = await requestLink();
    const short = await reset(token, "court");
    assert.equal(short.status, 400);
    assert.equal(short.json?.message, "Password must contain at least 8 characters");
    assert.equal(users[0]!.passwordHash, "old-hash");
  });
});
