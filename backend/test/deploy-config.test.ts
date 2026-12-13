import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";

import { allowPublicKeyRetrieval, databaseConfig, databaseUrl } from "../src/config/database-config.js";

// Shape of the URL a Railway MySQL service exposes as MYSQL_URL (fake values).
const RAILWAY_URL = "mysql://root:p%40ss-word@mysql.railway.internal:3306/railway";

describe("database configuration", () => {
  it("reads everything from DATABASE_URL (Railway)", () => {
    assert.deepEqual(databaseConfig({ DATABASE_URL: RAILWAY_URL }), {
      host: "mysql.railway.internal",
      port: 3306,
      user: "root",
      password: "p@ss-word",
      database: "railway",
    });
  });

  it("falls back to MYSQL_URL", () => {
    assert.equal(databaseUrl({ MYSQL_URL: RAILWAY_URL }), RAILWAY_URL);
    assert.equal(databaseConfig({ MYSQL_URL: RAILWAY_URL })?.host, "mysql.railway.internal");
  });

  it("prefers the separate DATABASE_HOST variables when set (local setup)", () => {
    const config = databaseConfig({
      DATABASE_URL: RAILWAY_URL,
      DATABASE_HOST: "localhost",
      DATABASE_USER: "no9ta",
      DATABASE_PASSWORD: "x",
      DATABASE_NAME: "no9ta",
    });
    assert.equal(config?.host, "localhost");
    assert.equal(config?.database, "no9ta");
  });

  it("returns null when nothing is configured, and rejects malformed URLs", () => {
    assert.equal(databaseConfig({}), null);
    assert.throws(() => databaseConfig({ DATABASE_URL: "not a url" }), /mysql:\/\/user:password@host/);
    assert.throws(() => databaseConfig({ DATABASE_URL: "postgres://u:p@h:5432/db" }), /mysql:\/\//);
    assert.throws(() => databaseConfig({ DATABASE_URL: "mysql://u:p@h:3306/" }), /mysql:\/\//);
  });

  it("allows public key retrieval only locally and on Railway's private network", () => {
    assert.equal(allowPublicKeyRetrieval("localhost", {}), true);
    assert.equal(allowPublicKeyRetrieval("mysql.railway.internal", {}), true);
    assert.equal(allowPublicKeyRetrieval("db.example.com", {}), false);
    assert.equal(allowPublicKeyRetrieval("db.example.com", { DATABASE_ALLOW_PUBLIC_KEY_RETRIEVAL: "true" }), true);
  });
});

describe("password reset without SMTP in production", () => {
  it("writes the link to the server logs only", () => {
    // Fresh process: env.ts is read once, at import, with NODE_ENV=production.
    const script = `
      const { sendPasswordResetEmail } = await import("./src/services/mail.service.ts");
      await sendPasswordResetEmail({ email: "owner@example.test", name: "Owner" }, "https://app.example.test/reinitialiser-mot-de-passe?token=abc123");
    `;
    const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", script], {
      cwd: path.join(__dirname, ".."),
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        NODE_ENV: "production",
        DATABASE_URL: RAILWAY_URL,
        JWT_SECRET: "x".repeat(48),
        APP_URL: "https://app.example.test",
        CORS_ORIGINS: "https://app.example.test",
        SMTP_HOST: "",
        DOTENV_CONFIG_PATH: "does-not-exist.env",
      },
    });

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /SMTP non configuré : email NON envoyé/);
    assert.match(result.stderr, /owner@example\.test/);
    assert.match(result.stderr, /token=abc123/);
  });
});
