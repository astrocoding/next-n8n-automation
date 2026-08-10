import { NextRequest } from "next/server";
import argon2 from "argon2";
import { z } from "zod";
import { pool } from "@/lib/db/pool";
import { requireActiveSession } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { createAuditLog } from "@/features/audit/service";

const updateProfileSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters.").max(100),
    address: z.string().optional().nullable(),
    password: z.string().optional().nullable(),
    confirmPassword: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.password && data.password.trim()) {
        return data.password.length >= 8;
      }
      return true;
    },
    {
      message: "Password must be at least 8 characters long.",
      path: ["password"],
    }
  )
  .refine(
    (data) => {
      if (data.password && data.password.trim()) {
        return data.password === data.confirmPassword;
      }
      return true;
    },
    {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    }
  );

export async function PUT(req: NextRequest) {
  try {
    const sessionUser = await requireActiveSession();

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "BAD_REQUEST", "Invalid JSON payload.");
    }

    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return apiError(422, "VALIDATION_ERROR", firstIssue?.message || "Validation failed.");
    }

    const { name, address, password } = parsed.data;
    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    let updatedRow: { id: string; name: string; email: string; role: string; address: string | null };

    const cleanAddress = address && address.trim() ? address.trim() : null;

    if (password && password.trim()) {
      const passwordHash = await argon2.hash(password.trim());
      const { rows } = await pool.query<{ id: string; name: string; email: string; role: string; address: string | null }>(
        `UPDATE users
         SET name = $1, address = $2, password_hash = $3, updated_at = NOW()
         WHERE id = $4 AND deleted_at IS NULL
         RETURNING id, name, email, role, address`,
        [name.trim(), cleanAddress, passwordHash, sessionUser.userId]
      );
      if (!rows[0]) {
        return apiError(404, "RESOURCE_NOT_FOUND", "User not found or inactive.");
      }
      updatedRow = rows[0];
    } else {
      const { rows } = await pool.query<{ id: string; name: string; email: string; role: string; address: string | null }>(
        `UPDATE users
         SET name = $1, address = $2, updated_at = NOW()
         WHERE id = $3 AND deleted_at IS NULL
         RETURNING id, name, email, role, address`,
        [name.trim(), cleanAddress, sessionUser.userId]
      );
      if (!rows[0]) {
        return apiError(404, "RESOURCE_NOT_FOUND", "User not found or inactive.");
      }
      updatedRow = rows[0];
    }

    await createAuditLog({
      userId: sessionUser.userId,
      action: "USER_PROFILE_UPDATE",
      module: "auth",
      oldData: { name: sessionUser.name, email: sessionUser.email },
      newData: { name: updatedRow.name, email: updatedRow.email, address: updatedRow.address, passwordUpdated: !!password },
      ipAddress,
      userAgent,
    });

    return apiSuccess(
      {
        id: updatedRow.id,
        name: updatedRow.name,
        email: updatedRow.email,
        role: updatedRow.role,
        address: updatedRow.address,
      },
      "Profile updated successfully."
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
