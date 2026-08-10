import { NextRequest } from "next/server";
import { requireActiveSession } from "@/lib/auth/guards";
import { notificationBus } from "@/features/notifications/queries";
import { AppNotification } from "@/features/notifications/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireActiveSession();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(`event: connected\ndata: ${JSON.stringify({ userId: user.userId })}\n\n`)
        );

        const listener = (notification: AppNotification) => {
          try {
            controller.enqueue(
              encoder.encode(`event: notification\ndata: ${JSON.stringify(notification)}\n\n`)
            );
          } catch {
            // Stream closed
          }
        };

        const eventName = `notification:${user.userId}`;
        notificationBus.on(eventName, listener);

        const heartbeat = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(`: keep-alive\n\n`));
          } catch {
            clearInterval(heartbeat);
          }
        }, 25000);

        req.signal.addEventListener("abort", () => {
          notificationBus.removeListener(eventName, listener);
          clearInterval(heartbeat);
        });
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }
}
