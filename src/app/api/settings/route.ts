import { NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveSession } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { getUserSettings, updateUserSettings } from "@/features/settings/queries";

const updateSettingsSchema = z.object({
  autoRetrieve: z.boolean().optional(),
  period: z.enum(["daily", "weekly", "monthly", "annually"]).optional(),
  timezone: z.string().optional(),
  notification: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireActiveSession();
    const settings = await getUserSettings(user.userId);
    return apiSuccess(settings, "User settings retrieved successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireActiveSession();

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "BAD_REQUEST", "Invalid JSON payload.");
    }

    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return apiError(422, "VALIDATION_ERROR", firstIssue?.message || "Validation failed.");
    }

    const updated = await updateUserSettings(user.userId, parsed.data);
    return apiSuccess(updated, "User settings updated successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}
