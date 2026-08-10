import { SignJWT, jwtVerify, JWTPayload } from "jose";
import crypto from "node:crypto";

const SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET || "fallback_super_secret_key_must_be_configured_in_env_32chars"
);

export interface AccessTokenPayload extends JWTPayload {
  sub: string; // User ID
  sid: string; // Session ID
  role: "user" | "superadmin";
  jti: string; // Unique access token JTI
}

export async function signAccessToken(
  payload: Omit<AccessTokenPayload, "jti">,
  ttlSeconds = 900 // 15 mins default
): Promise<{ token: string; jti: string }> {
  const jti = crypto.randomUUID();
  const token = await new SignJWT({ ...payload, jti })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(SECRET);

  return { token, jti };
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET, {
      algorithms: ["HS256"],
    });
    return payload as AccessTokenPayload;
  } catch {
    return null;
  }
}
