import { NextRequest } from "next/server";

/**
 * Extract clean single client IP address from NextRequest headers.
 * Safe for PostgreSQL INET column type (handles Cloudflare/Nginx comma-separated X-Forwarded-For).
 */
export function extractClientIp(req: NextRequest): string | null {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor && forwardedFor.trim()) {
    // X-Forwarded-For can be: "36.90.70.157, 162.158.163.226" -> pick first IP
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = req.headers.get("x-real-ip");
  if (realIp && realIp.trim()) {
    return realIp.trim();
  }

  return null;
}
