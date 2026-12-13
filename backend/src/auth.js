import crypto from "node:crypto";

/**
 * Minimal, dependency-free auth for the demo product.
 * - Passwords: scrypt with a per-user random salt (never logged, never stored plain).
 * - Sessions: HMAC-SHA256 signed token (JWT-shaped: header.payload.signature),
 *   7-day expiry. Set AUTH_SECRET in production (Render env). The dev fallback
 *   secret only exists so local/demo runs work out of the box.
 */

const DEV_SECRET = "businessiq-dev-only-secret-change-me";
const secret = process.env.AUTH_SECRET || DEV_SECRET;
if (!process.env.AUTH_SECRET) {
  console.warn(
    "AUTH_SECRET is not set — using the built-in dev secret for auth tokens. " +
      "Set AUTH_SECRET in the Render dashboard for production."
  );
}

export const DEMO_USER = {
  name: "Demo Owner",
  email: "demo@businessiq.app",
  password: "demo1234",
};

const b64url = (input) =>
  Buffer.from(input).toString("base64url");

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith("scrypt:")) return false;
  const [, salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expected, "hex");
  return (
    actual.length === expectedBuf.length &&
    crypto.timingSafeEqual(actual, expectedBuf)
  );
}

export function signToken(user) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(
    JSON.stringify({
      sub: String(user.id),
      name: user.name,
      email: user.email,
      iat: now,
      exp: now + 7 * 24 * 60 * 60, // 7 days
    })
  );
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${header}.${payload}`)
    .digest("base64url");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!claims.exp || claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignup({ name, email, password }) {
  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return "Please enter your name.";
  }
  if (!email || typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return "Please enter a valid email address.";
  }
  if (!password || typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  return null;
}

export function validateLogin({ email, password }) {
  if (!email || typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return "Please enter a valid email address.";
  }
  if (!password || typeof password !== "string" || !password.length) {
    return "Please enter your password.";
  }
  return null;
}

export const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
});
