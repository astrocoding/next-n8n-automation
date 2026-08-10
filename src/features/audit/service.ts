import crypto from "node:crypto";
import { PoolClient } from "pg";
import { pool } from "@/lib/db/pool";
import { AuditAction } from "./constants";

const SENSITIVE_KEYS = new Set([
  "password",
  "password_hash",
  "passwordhash",
  "confirmPassword",
  "confirmpassword",
  "accesstoken",
  "refreshtoken",
  "tokenhash",
  "secret",
  "authorization",
  "cookie",
  "authsecret",
  "google_secret",
]);

function redactSensitiveData<T>(data: T): T {
  if (!data || typeof data !== "object") return data;

  if (Array.isArray(data)) {
    return data.map(redactSensitiveData) as unknown as T;
  }

  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      redacted[key] = "[REDACTED]";
    } else if (value && typeof value === "object") {
      redacted[key] = redactSensitiveData(value);
    } else {
      redacted[key] = value;
    }
  }

  return redacted as T;
}

function sanitizeInetIp(ip?: string | null): string | null {
  if (!ip || !ip.trim()) return null;
  const first = ip.split(",")[0]?.trim();
  return first || null;
}

export interface CreateAuditLogParams {
  userId?: string | null;
  action: AuditAction | string;
  module: string;
  oldData?: unknown;
  newData?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function createAuditLog(
  params: CreateAuditLogParams,
  client?: PoolClient
): Promise<void> {
  const { userId, action, module: mod, oldData, newData, ipAddress, userAgent } = params;

  const id = crypto.randomUUID();
  const safeOld = oldData ? JSON.stringify(redactSensitiveData(oldData)) : null;
  const safeNew = newData ? JSON.stringify(redactSensitiveData(newData)) : null;
  const cleanIp = sanitizeInetIp(ipAddress);

  const queryText = `
    INSERT INTO audit_logs (id, user_id, action, module, old_data, new_data, ip_address, user_agent, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
  `;
  const values = [id, userId || null, action, mod, safeOld, safeNew, cleanIp, userAgent || null];

  if (client) {
    await client.query(queryText, values);
  } else {
    await pool.query(queryText, values);
  }
}
