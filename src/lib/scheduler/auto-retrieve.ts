import { pool } from "@/lib/db/pool";
import { createAndDispatchNotification } from "@/features/notifications/queries";
import { createAuditLog } from "@/features/audit/service";

// Memory cache to track execution per user per date string (YYYY-MM-DD)
const executedTodayCache = new Set<string>();

function getUserDateString(timezone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(new Date()); // YYYY-MM-DD
  } catch {
    return new Date().toISOString().split("T")[0]!;
  }
}

function getUserCurrentHourMinute(timezone: string): { hour: number; minute: number } {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
    return { hour, minute };
  } catch {
    const now = new Date();
    return { hour: now.getHours(), minute: now.getMinutes() };
  }
}

export async function checkAndExecuteAutoRetrieve(): Promise<void> {
  try {
    const { rows } = await pool.query<{
      user_id: string;
      timezone: string;
      auto_retrieve: boolean;
    }>(
      `SELECT us.user_id, us.timezone, us.auto_retrieve
       FROM user_settings us
       JOIN users u ON us.user_id = u.id
       WHERE us.auto_retrieve = TRUE AND u.status = 'active' AND u.deleted_at IS NULL`
    );

    for (const setting of rows) {
      const tz = setting.timezone || "Asia/Jakarta";
      const { hour, minute } = getUserCurrentHourMinute(tz);

      // Check if current time is 05:00 AM (05:00 - 05:01)
      if (hour === 5 && minute <= 2) {
        const dateStr = getUserDateString(tz);
        const cacheKey = `executed:${setting.user_id}:${dateStr}`;

        if (!executedTodayCache.has(cacheKey)) {
          executedTodayCache.add(cacheKey);

          // Trigger N8N retrieve webhook in background
          const webhookUrl =
            process.env.N8N_WEBHOOK_URL ||
            "http://localhost:5678/webhook/marketplace-script-automation";
          const webhookSecret = process.env.N8N_WEBHOOK_SECRET || "password123";

          const today = new Date();
          const yesterday = new Date(today.getTime() - 86400000);
          const tomorrow = new Date(today.getTime() + 86400000);

          const formatYMD = (d: Date) => {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            return `${y}/${m}/${day}`;
          };

          const gmailAfterDate = formatYMD(yesterday);
          const gmailBeforeDate = formatYMD(tomorrow);
          const filterDisplay = `Automated Daily 05:00 AM Run (${dateStr})`;

          const payload = {
            source: "auto-retrieve-scheduler-05am",
            request_id: `auto-${Date.now()}-${setting.user_id.slice(0, 8)}`,
            requested_at: new Date().toISOString(),
            timezone: tz,
            gmail_after_date: gmailAfterDate,
            gmail_before_date: gmailBeforeDate,
            filter_display: filterDisplay,
            user_id: setting.user_id,
          };

          const headers: Record<string, string> = {
            Accept: "application/json",
            "Content-Type": "application/json",
          };

          if (webhookSecret) {
            headers["Authorization"] = webhookSecret;
            headers["X-Rekap-Key"] = webhookSecret;
          }

          try {
            const res = await fetch(webhookUrl, {
              method: "POST",
              headers,
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(30000),
            });

            const status = res.status;
            await createAuditLog({
              userId: setting.user_id,
              action: "AUTO_RETRIEVE_05AM_TRIGGER",
              module: "settings",
              newData: { timezone: tz, dateStr, status, webhookUrl },
            });

            await createAndDispatchNotification(setting.user_id, {
              title: "Automated Daily Email Retrieval",
              message: `Automatically triggered N8N email automation at 05:00 AM (${tz}). Status ${status} OK.`,
              type: "retrieve_automation",
              metadata: { timezone: tz, dateStr, status, filterDisplay },
            });
          } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : "Webhook fetch failed";
            await createAuditLog({
              userId: setting.user_id,
              action: "AUTO_RETRIEVE_05AM_ERROR",
              module: "settings",
              newData: { timezone: tz, dateStr, error: errorMsg },
            });
          }
        }
      }
    }
  } catch (err) {
    console.error("Auto retrieve scheduler error:", err);
  }
}

// Global singleton flag to prevent multiple setInterval timers
let isSchedulerRunning = false;

export function initAutoRetrieveScheduler(): void {
  if (isSchedulerRunning) return;
  isSchedulerRunning = true;

  // Run check immediately on boot
  checkAndExecuteAutoRetrieve().catch(() => {});

  // Run check every 30 seconds
  setInterval(() => {
    checkAndExecuteAutoRetrieve().catch(() => {});
  }, 30000);
}
