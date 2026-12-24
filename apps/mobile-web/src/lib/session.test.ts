import assert from "node:assert/strict";
import { test } from "node:test";
import { jwtExpiry, needsRefresh, normalizeMobile, safeNext } from "./session.ts";

const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

test("reads exp and refreshes near expiry", () => {
  assert.equal(jwtExpiry(jwt({ exp: 1000 })), 1000);
  assert.equal(jwtExpiry("garbage"), null);
  assert.equal(needsRefresh(jwt({ exp: 1000 }), 900), false);
  assert.equal(needsRefresh(jwt({ exp: 1000 }), 950), true);
  assert.equal(needsRefresh(undefined, 0), true);
});

test("normalises Indian mobile numbers", () => {
  assert.equal(normalizeMobile("98450 12345"), "9845012345");
  assert.equal(normalizeMobile("+91 98450-12345"), "9845012345");
  assert.equal(normalizeMobile("09845012345"), "9845012345");
  assert.equal(normalizeMobile("5845012345"), null);
  assert.equal(normalizeMobile("98450"), null);
});

test("post-login redirect stays on this site", () => {
  assert.equal(safeNext("/cart"), "/cart");
  assert.equal(safeNext("//evil.com"), "/account");
  assert.equal(safeNext("https://evil.com"), "/account");
  assert.equal(safeNext("/\\evil.com"), "/account");
  assert.equal(safeNext(null), "/account");
});
