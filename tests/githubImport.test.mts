import assert from "node:assert/strict";
import { parseGithubUrl } from "../server/lib/github";
import {
  decryptSecret,
  encryptSecret,
  signOAuthState,
  verifyOAuthState,
} from "../server/lib/crypto";

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log("PASS ", name);
  } catch (err) {
    console.error("FAIL ", name);
    throw err;
  }
}

test("parses standard GitHub repo URL", () => {
  assert.deepEqual(parseGithubUrl("https://github.com/vercel/ms"), {
    owner: "vercel",
    name: "ms",
    full_name: "vercel/ms",
  });
});

test("parses GitHub URL with .git, trailing slash, or subpath", () => {
  assert.deepEqual(parseGithubUrl("https://github.com/expressjs/express.git"), {
    owner: "expressjs",
    name: "express",
    full_name: "expressjs/express",
  });
  assert.deepEqual(parseGithubUrl("https://github.com/sindresorhus/is/tree/main/source"), {
    owner: "sindresorhus",
    name: "is",
    full_name: "sindresorhus/is",
  });
  assert.deepEqual(parseGithubUrl("github.com/Erva-S/Archly-/"), {
    owner: "Erva-S",
    name: "Archly-",
    full_name: "Erva-S/Archly-",
  });
});

test("rejects invalid or non-GitHub repository URLs", () => {
  for (const bad of [
    "",
    "not-a-url",
    "https://gitlab.com/org/repo",
    "https://github.com/only-owner",
    "ftp://github.com/owner/repo",
    "https://github.com/owner/..",
  ]) {
    assert.throws(() => parseGithubUrl(bad), /GitHub|URL|owner/i);
  }
});

test("encrypts and decrypts GitHub access tokens round-trip", () => {
  const sample = "gho_exampleSecretToken1234567890";
  const enc = encryptSecret(sample);
  assert.notEqual(enc, sample);
  assert.ok(!enc.includes(sample));
  assert.equal(decryptSecret(enc), sample);
});

test("signs and verifies OAuth state and rejects tampering or expiry", () => {
  const state = signOAuthState({
    userId: "user-123",
    includePrivate: true,
    exp: Date.now() + 60_000,
    nonce: "abc",
  });
  const verified = verifyOAuthState(state);
  assert.equal(verified?.userId, "user-123");
  assert.equal(verified?.includePrivate, true);

  assert.equal(verifyOAuthState(`${state}tamper`), null);

  const expired = signOAuthState({
    userId: "user-123",
    includePrivate: false,
    exp: Date.now() - 1000,
    nonce: "abc",
  });
  assert.equal(verifyOAuthState(expired), null);
});

console.log("\nAll GitHub import & security checks passed.");
