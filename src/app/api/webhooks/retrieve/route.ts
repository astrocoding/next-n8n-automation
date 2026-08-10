import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { requireActiveSession } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { createAuditLog } from "@/features/audit/service";
import { createAndDispatchNotification } from "@/features/notifications/queries";

function formatDateDDMMYYYY(dateStr: string): string {
  const clean = dateStr.replace(/-/g, "/").trim();
  const parts = clean.split("/");
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
  }
  return dateStr;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireActiveSession();

    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      // Body empty or invalid JSON is acceptable, defaults will apply
    }

    const defaultWebhookUrl =
      process.env.N8N_WEBHOOK_URL ||
      "http://localhost:5678/webhook/marketplace-script-automation";
    const targetUrl =
      typeof body.webhook_url === "string" && body.webhook_url.trim()
        ? body.webhook_url.trim()
        : defaultWebhookUrl;

    const webhookSecret = process.env.N8N_WEBHOOK_SECRET || "password123";
    const timeoutSeconds = parseInt(
      process.env.N8N_REQUEST_TIMEOUT_SECONDS || "300",
      10
    );

    let finalAfterDate =
      typeof body.gmail_after_date === "string" ? body.gmail_after_date : "";
    let finalBeforeDate =
      typeof body.gmail_before_date === "string" ? body.gmail_before_date : "";
    let finalFilterDisplay =
      typeof body.filter_display === "string" ? body.filter_display : "";

    if (body.start_date && body.end_date) {
      const start = String(body.start_date).trim();
      const end = String(body.end_date).trim();

      const startDateObj = new Date(start);
      const endDateObj = new Date(end);

      const afterDateObj = new Date(startDateObj.getTime() - 86400000);
      const beforeDateObj = new Date(endDateObj.getTime() + 86400000);

      const formatYMD = (d: Date) => {
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, "0");
        const day = String(d.getUTCDate()).padStart(2, "0");
        return `${y}/${m}/${day}`;
      };

      finalAfterDate = formatYMD(afterDateObj);
      finalBeforeDate = formatYMD(beforeDateObj);
      finalFilterDisplay = `${formatDateDDMMYYYY(start)} sampai ${formatDateDDMMYYYY(end)}`;
    } else {
      if (!finalAfterDate) finalAfterDate = "2026/06/30";
      if (!finalBeforeDate) finalBeforeDate = "2026/08/10";
      if (!finalFilterDisplay) finalFilterDisplay = "01/07/2026 sampai 09/08/2026";
    }

    const requestId = crypto.randomUUID();
    const requestedAt = new Date().toISOString();

    const payload = {
      source: "combined-marketplace-streamlit",
      request_id: requestId,
      requested_at: requestedAt,
      timezone: "Asia/Jakarta",
      gmail_after_date: finalAfterDate.replace(/-/g, "/"),
      gmail_before_date: finalBeforeDate.replace(/-/g, "/"),
      filter_display: finalFilterDisplay,
      user_id: user.userId,
    };

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };

    if (webhookSecret) {
      headers["Authorization"] = webhookSecret;
      headers["X-Rekap-Key"] = webhookSecret;
    }

    const ipAddress =
      req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    let webhookStatus = 200;
    let n8nResponseBody: unknown = null;

    try {
      const response = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutSeconds * 1000),
      });

      webhookStatus = response.status;
      const text = await response.text();
      try {
        n8nResponseBody = JSON.parse(text);
      } catch {
        n8nResponseBody = text;
      }

      if (!response.ok) {
        await createAuditLog({
          userId: user.userId,
          action: "WEBHOOK_TRIGGER_FAILED",
          module: "transactions",
          newData: { targetUrl, webhookStatus, responseBody: n8nResponseBody },
          ipAddress,
          userAgent,
        });

        return apiError(
          webhookStatus,
          "INTERNAL_ERROR",
          `n8n webhook error: ${response.statusText}`
        );
      }
    } catch (fetchErr) {
      const errorMsg =
        fetchErr instanceof Error ? fetchErr.message : "Webhook request failed";

      await createAuditLog({
        userId: user.userId,
        action: "WEBHOOK_TRIGGER_ERROR",
        module: "transactions",
        newData: { targetUrl, error: errorMsg },
        ipAddress,
        userAgent,
      });

      return apiError(
        502,
        "INTERNAL_ERROR",
        `Failed to dispatch webhook: ${errorMsg}`
      );
    }

    await createAuditLog({
      userId: user.userId,
      action: "WEBHOOK_TRIGGER_SUCCESS",
      module: "transactions",
      newData: { targetUrl, requestId, webhookStatus, payload },
      ipAddress,
      userAgent,
    });

    // Dispatch real-time notification
    await createAndDispatchNotification(user.userId, {
      title: "N8N Email Automation Triggered",
      message: `Retrieve request (${finalFilterDisplay}) dispatched to N8N webhook (Status ${webhookStatus} OK).`,
      type: "retrieve_automation",
      metadata: { targetUrl, requestId, filter_display: finalFilterDisplay },
    });

    return apiSuccess(
      {
        triggered: true,
        request_id: requestId,
        target_url: targetUrl,
        n8n_response: n8nResponseBody,
      },
      "Webhook triggered successfully"
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
