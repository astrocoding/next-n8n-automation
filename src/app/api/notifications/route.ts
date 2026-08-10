import { NextRequest } from "next/server";
import { requireActiveSession } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { handleRouteError } from "@/lib/http/error";
import { getUserNotifications, markNotificationsAsRead } from "@/features/notifications/queries";

export async function GET() {
  try {
    const user = await requireActiveSession();
    const result = await getUserNotifications(user.userId);
    return apiSuccess(
      {
        items: result.data,
        unreadCount: result.unreadCount,
      },
      "Notifications retrieved successfully."
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireActiveSession();
    let notificationId: string | undefined;

    try {
      const body = (await req.json()) as { id?: string };
      notificationId = body.id;
    } catch {
      // Body optional (if empty, marks all as read)
    }

    await markNotificationsAsRead(user.userId, notificationId);
    return apiSuccess({ success: true }, "Notifications marked as read.");
  } catch (err) {
    return handleRouteError(err);
  }
}
