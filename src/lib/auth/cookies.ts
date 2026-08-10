import { ResponseCookies } from "next/dist/compiled/@edge-runtime/cookies";

export const ACCESS_COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-access_token" : "access_token";
export const REFRESH_COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-refresh_token" : "refresh_token";

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "strict" | "none";
  path: string;
  maxAge?: number;
}

export function getBaseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };
}

export function setAuthCookies(
  cookies: ResponseCookies,
  accessToken: string,
  refreshToken: string,
  accessTtlSeconds = 900,
  refreshTtlSeconds = 2592000
) {
  const base = getBaseCookieOptions();

  cookies.set(ACCESS_COOKIE_NAME, accessToken, {
    ...base,
    maxAge: accessTtlSeconds,
  });

  cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    ...base,
    maxAge: refreshTtlSeconds,
  });
}

export function clearAuthCookies(cookies: ResponseCookies) {
  const base = getBaseCookieOptions();

  cookies.set(ACCESS_COOKIE_NAME, "", {
    ...base,
    maxAge: 0,
  });

  cookies.set(REFRESH_COOKIE_NAME, "", {
    ...base,
    maxAge: 0,
  });

  cookies.set("authjs.session-token", "", {
    ...base,
    maxAge: 0,
  });

  cookies.set("__Secure-authjs.session-token", "", {
    ...base,
    maxAge: 0,
  });

  cookies.set("next-auth.session-token", "", {
    ...base,
    maxAge: 0,
  });

  cookies.set("__Secure-next-auth.session-token", "", {
    ...base,
    maxAge: 0,
  });
}
