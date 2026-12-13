import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isConfirmed,
  isTestEmail,
  partitionShops,
  refusalReason,
} from "../scripts/cleanup-test-data.lib.js";

describe("cleanup-test-data", () => {
  it("only matches the test email domains", () => {
    assert.equal(isTestEmail("claude.test.1@example.com"), true);
    assert.equal(isTestEmail("  Someone@No9ta.Test "), true);
    assert.equal(isTestEmail("walid@gmail.com"), false);
    assert.equal(isTestEmail("me@example.com.ma"), false);
    assert.equal(isTestEmail("example.com@gmail.com"), false);
    assert.equal(isTestEmail("staff@no9ta.ma"), false);
  });

  it("never runs in production", () => {
    assert.match(
      refusalReason({ NODE_ENV: "production", DATABASE_HOST: "localhost" }) ?? "",
      /production/
    );
  });

  it("refuses a remote database unless explicitly allowed", () => {
    assert.notEqual(refusalReason({ NODE_ENV: "development", DATABASE_HOST: "db.no9ta.ma" }), null);
    assert.equal(
      refusalReason({ NODE_ENV: "development", DATABASE_HOST: "db.no9ta.ma", CLEANUP_ALLOW_REMOTE_DB: "true" }),
      null
    );
    assert.notEqual(refusalReason({ NODE_ENV: "development" }), null);
    assert.equal(refusalReason({ NODE_ENV: "development", DATABASE_HOST: "localhost" }), null);
  });

  it("keeps a shop that also has a real owner", () => {
    assert.deepEqual(
      partitionShops([
        { shopId: "test-only", ownerEmails: ["a@example.com"] },
        { shopId: "shared", ownerEmails: ["a@example.com", "walid@gmail.com"] },
      ]),
      { toDelete: ["test-only"], kept: ["shared"] }
    );
  });

  it("requires typing the confirmation word", () => {
    assert.equal(isConfirmed("supprimer"), true);
    assert.equal(isConfirmed(" Supprimer \n"), true);
    assert.equal(isConfirmed("y"), false);
    assert.equal(isConfirmed(""), false);
  });
});
