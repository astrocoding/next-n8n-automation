import { NextResponse, NextRequest } from "next/server";
import { ACCESS_COOKIE_NAME } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/jwt";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isUserRoute = pathname.startsWith("/dashboard") || pathname.startsWith("/transactions");
  const isAdminRoute = pathname.startsWith("/admin");
  const isAuthRoute = pathname.startsWith("/login") || pathname.startsWith("/register");

  if (!isUserRoute && !isAdminRoute && !isAuthRoute) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ACCESS_COOKIE_NAME)?.value;
  const payload = token ? await verifyAccessToken(token) : null;

  const hasNextAuthCookie =
    request.cookies.has("authjs.session-token") ||
    request.cookies.has("__Secure-authjs.session-token") ||
    request.cookies.has("next-auth.session-token") ||
    request.cookies.has("__Secure-next-auth.session-token");

  const isAuthenticated = Boolean(payload || hasNextAuthCookie);

  // Protect user and admin routes
  if (isUserRoute || isAdminRoute) {
    if (!isAuthenticated) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (isAdminRoute && payload && payload.role !== "superadmin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  // Redirect authenticated user away from /login and /register
  if (isAuthRoute && isAuthenticated) {
    const destination = payload?.role === "superadmin" ? "/admin/dashboard" : "/dashboard";
    return NextResponse.redirect(new URL(destination, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/transactions/:path*", "/admin/:path*", "/login", "/register"],
};
