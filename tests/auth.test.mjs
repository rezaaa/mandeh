import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";
import { SignJWT } from "jose";
import {
  createSessionToken,
  credentialsMatch,
  getAuthConfig,
  SESSION_MAX_AGE,
  verifySessionToken,
} from "../lib/auth-session.ts";

const config = {
  username: "test-owner",
  password: " test-password-رمز ",
  secret: "test-secret-only-0123456789abcdef0123456789abcdef",
};
const envKeys = ["AUTH_USERNAME", "AUTH_PASSWORD", "AUTH_SECRET"];
const originalEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));

beforeEach(() => {
  process.env.AUTH_USERNAME = config.username;
  process.env.AUTH_PASSWORD = config.password;
  process.env.AUTH_SECRET = config.secret;
});

afterEach(() => {
  for (const key of envKeys) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

test("configuration fails closed for absent credentials or a short secret", () => {
  assert.deepEqual(getAuthConfig(), config);
  for (const key of envKeys) {
    const value = process.env[key];
    delete process.env[key];
    assert.equal(getAuthConfig(), null);
    process.env[key] = value;
  }
  process.env.AUTH_SECRET = "short";
  assert.equal(getAuthConfig(), null);
});

test("credentials are exact, case-sensitive, and preserve password whitespace", () => {
  assert.equal(credentialsMatch(config.username, config.password, config), true);
  for (const [username, password] of [
    ["wrong", config.password],
    [config.username.toUpperCase(), config.password],
    [config.username, "wrong"],
    [config.username, config.password.trim()],
    [null, null],
    [new Blob(["file"]), config.password],
    ["x".repeat(257), config.password],
    [config.username, "x".repeat(1025)],
  ]) {
    assert.equal(credentialsMatch(username, password, config), false);
  }
});

test("sessions are valid, unique, expire in 12 hours, and contain no credentials", async () => {
  const token = await createSessionToken(config);
  assert.equal(await verifySessionToken(token), true);
  assert.notEqual(token, await createSessionToken(config));
  const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url"));
  assert.equal(payload.exp - payload.iat, SESSION_MAX_AGE);
  assert.equal(JSON.stringify(payload).includes(config.username), false);
  assert.equal(JSON.stringify(payload).includes(config.password), false);
});

test("missing, malformed, oversized, and tampered cookies are rejected", async () => {
  const token = await createSessionToken(config);
  const [header, payload, signature] = token.split(".");
  for (const badToken of [
    undefined, "", "not-a-session", "x".repeat(2049),
    `${header}.${payload}.${signature[0] === "a" ? "b" : "a"}${signature.slice(1)}`,
    `${header}.${Buffer.from('{"sub":"owner"}').toString("base64url")}.${signature}`,
  ]) {
    assert.equal(await verifySessionToken(badToken), false);
  }
});

test("rotating any auth setting invalidates existing sessions", async () => {
  const token = await createSessionToken(config);
  for (const key of envKeys) {
    const original = process.env[key];
    process.env[key] = `${original}-changed`;
    assert.equal(await verifySessionToken(token), false);
    process.env[key] = original;
  }
  delete process.env.AUTH_PASSWORD;
  assert.equal(await verifySessionToken(token), false);
});

test("expired, wrong-audience, wrong-subject, and wrong-algorithm tokens are rejected", async () => {
  const now = Math.floor(Date.now() / 1000);
  const key = createHmac("sha256", config.secret)
    .update(JSON.stringify([config.username, config.password])).digest();
  const valid = {
    sub: "owner", iss: "mandeh", aud: "mandeh", jti: "test-session",
    iat: now, exp: now + SESSION_MAX_AGE,
  };
  for (const [claims, algorithm] of [
    [{ ...valid, exp: now - 1 }, "HS256"],
    [{ ...valid, iat: now - SESSION_MAX_AGE - 1 }, "HS256"],
    [{ ...valid, aud: "another-app" }, "HS256"],
    [{ ...valid, iss: "another-app" }, "HS256"],
    [{ ...valid, sub: "another-user" }, "HS256"],
    [{ ...valid, exp: undefined }, "HS256"],
    [valid, "HS384"],
  ]) {
    const token = await new SignJWT(claims).setProtectedHeader({ alg: algorithm }).sign(key);
    assert.equal(await verifySessionToken(token), false);
  }
});
