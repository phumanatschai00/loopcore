import { query, queryOne } from "@/lib/db";
import { createNotification } from "@/lib/audit";
import { dispatchLineNotification } from "@/lib/line-notify";

export interface StatusChangeNotifyParams {
  userId?: string | null;
  email?: string | null;
  eventType: "order" | "claim" | "repair" | "trade_in";
  referenceCode?: string | null;
  title: string;
  message: string;
  linkUrl?: string;
}

/**
 * Unified notification dispatcher: in-app notification + LINE OA + Email log.
 */
export async function dispatchStatusChangeNotification(
  params: StatusChangeNotifyParams
): Promise<void> {
  if (!params.userId) return;

  await createNotification({
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.eventType === "claim" ? "repair" : params.eventType,
    linkUrl: params.linkUrl ?? "/services",
  });

  await dispatchLineNotification({
    userId: params.userId,
    eventType: params.eventType,
    referenceCode: params.referenceCode ?? null,
    message: `LOOPCORE: ${params.title} — ${params.message}`,
  });

  try {
    let recipientEmail = params.email ?? null;
    if (!recipientEmail) {
      const u = await queryOne<{ email: string }>(
        "SELECT email FROM users WHERE id = $1",
        [params.userId]
      );
      recipientEmail = u?.email ?? null;
    }

    await query(
      `INSERT INTO email_notification_logs (
         user_id, recipient_email, event_type, reference_code, subject, body, delivery_status
       ) VALUES ($1, $2, $3, $4, $5, $6, 'queued')`,
      [
        params.userId,
        recipientEmail,
        params.eventType,
        params.referenceCode ?? null,
        params.title,
        params.message,
      ]
    );
  } catch (err) {
    console.error("Email notification log error:", err);
  }
}
