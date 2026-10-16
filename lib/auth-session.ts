import "server-only";

import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "mandeh_session";
export const SESSION_MAX_AGE = 12 * 60 * 60;

export function getAuthConfig() {
  const username = process.env.AUTH_USERNAME;
  const password = process.env.AUTH_PASSWORD;
  const secret = process.env.AUTH_SECRET;

  if (
    !username || username.length > 256 ||
    !password || password.length > 1024 ||
    !secret || Buffer.byteLength(secret) < 32
  ) {
    return null;
  }

  return { username, password, secret };
}

type AuthConfig = NonNullable<ReturnType<typeof getAuthConfig>>;

function equalCredential(actual: string, expected: string) {
  return timingSafeEqual(
    createHash("sha256").update(actual).digest(),
    createHash("sha256").update(expected).digest(),
  );
}

export function credentialsMatch(username: unknown, password: unknown, config: AuthConfig) {
  if (
    typeof username !== "string" || username.length > 256 ||
    typeof password !== "string" || password.length > 1024
  ) {
    return false;
  }

  // Always compare both fields, using fixed-length digests.
  const usernameMatches = equalCredential(username, config.username);
  const passwordMatches = equalCredential(password, config.password);
  return usernameMatches && passwordMatches;
}

function signingKey(config: AuthConfig) {
  // Changing either credential or the secret also invalidates existing sessions.
  return createHmac("sha256", config.secret)
    .update(JSON.stringify([config.username, config.password]))
    .digest();
}

export async function createSessionToken(config: AuthConfig) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("owner")
    .setIssuer("mandeh")
    .setAudience("mandeh")
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(signingKey(config));
}

export async function verifySessionToken(token: string | undefined) {
  const config = getAuthConfig();
  if (!config || !token || token.length > 2048) return false;

  try {
    const { payload } = await jwtVerify(token, signingKey(config), {
      algorithms: ["HS256"],
      issuer: "mandeh",
      audience: "mandeh",
      subject: "owner",
      maxTokenAge: SESSION_MAX_AGE,
      requiredClaims: ["exp", "iat", "jti"],
    });
    return typeof payload.jti === "string";
  } catch {
    return false;
  }
}
