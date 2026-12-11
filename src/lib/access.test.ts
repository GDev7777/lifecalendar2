import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { apiToken, isApiKeyValid, isSessionValid, safeEqualStr, safeNextPath, sessionToken } from "./access.ts";

describe("access tokens", () => {
  it("are deterministic, URL-safe and differ between session and api", async () => {
    const s = await sessionToken("hunter2-long-password");
    const a = await apiToken("hunter2-long-password");
    assert.equal(s, await sessionToken("hunter2-long-password"));
    assert.notEqual(s, a);
    assert.match(a, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(a, await apiToken("other-password"));
  });

  it("gate is open when no password is configured", async () => {
    assert.equal(await isApiKeyValid(null, null), true);
    assert.equal(await isSessionValid(undefined, null), true);
  });

  it("api key must match the api token, not the session token or password", async () => {
    const pw = "pw-for-tests";
    assert.equal(await isApiKeyValid(await apiToken(pw), pw), true);
    assert.equal(await isApiKeyValid(await sessionToken(pw), pw), false);
    assert.equal(await isApiKeyValid(pw, pw), false);
    assert.equal(await isApiKeyValid(null, pw), false);
    assert.equal(await isApiKeyValid("", pw), false);
  });

  it("session cookie must match the session token, not the api token", async () => {
    const pw = "pw-for-tests";
    assert.equal(await isSessionValid(await sessionToken(pw), pw), true);
    assert.equal(await isSessionValid(await apiToken(pw), pw), false);
    assert.equal(await isSessionValid(undefined, pw), false);
  });

  it("safeEqualStr compares exactly", async () => {
    assert.equal(await safeEqualStr("abc", "abc"), true);
    assert.equal(await safeEqualStr("abc", "abd"), false);
    assert.equal(await safeEqualStr("abc", "abcd"), false);
  });
});

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    assert.equal(safeNextPath("/settings?u=abc&k=def"), "/settings?u=abc&k=def");
  });
  it("rejects anything that could leave the site", () => {
    const bad = ["https://evil.example", "//evil.example", "/\\evil.example", "/\\/evil", "settings", "/a\nb", 5, null, undefined];
    for (const value of bad) assert.equal(safeNextPath(value), "/settings", String(value));
  });
});
