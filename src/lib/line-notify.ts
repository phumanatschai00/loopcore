import { query, queryOne } from "@/lib/db";

export interface DispatchLineParams {
  userId?: string | null;
  eventType: "order" | "claim" | "repair" | "trade_in";
  referenceCode?: string | null;
  message: string;
}

export async function dispatchLineNotification(params: DispatchLineParams): Promise<{
  status: "sent" | "queued" | "skipped_unlinked" | "failed";
}> {
  if (!params.userId) {
    return { status: "skipped_unlinked" };
  }

  try {
    const userRow = await queryOne<{
      line_user_id: string | null;
      line_notify_enabled: boolean;
    }>(
      "SELECT line_user_id, line_notify_enabled FROM users WHERE id = $1",
      [params.userId]
    );

    if (!userRow?.line_user_id || !userRow.line_notify_enabled) {
      await query(
        `INSERT INTO line_notification_logs (user_id, line_user_id, event_type, reference_code, message, delivery_status)
         VALUES ($1, $2, $3, $4, $5, 'skipped_unlinked')`,
        [
          params.userId,
          userRow?.line_user_id ?? null,
          params.eventType,
          params.referenceCode ?? null,
          params.message,
        ]
      );
      return { status: "skipped_unlinked" };
    }

    const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
    if (!token) {
      await query(
        `INSERT INTO line_notification_logs (user_id, line_user_id, event_type, reference_code, message, delivery_status, provider_response)
         VALUES ($1, $2, $3, $4, $5, 'queued', '{"mode":"sandbox_no_token"}'::jsonb)`,
        [
          params.userId,
          userRow.line_user_id,
          params.eventType,
          params.referenceCode ?? null,
          params.message,
        ]
      );
      return { status: "queued" };
    }

    const res = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        to: userRow.line_user_id,
        messages: [{ type: "text", text: params.message }],
      }),
    });

    const status = res.ok ? "sent" : "failed";
    const respText = await res.text().catch(() => "");
    await query(
      `INSERT INTO line_notification_logs (user_id, line_user_id, event_type, reference_code, message, delivery_status, provider_response)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        params.userId,
        userRow.line_user_id,
        params.eventType,
        params.referenceCode ?? null,
        params.message,
        status,
        JSON.stringify({ httpStatus: res.status, body: respText.slice(0, 300) }),
      ]
    );
    return { status };
  } catch (err) {
    console.error("LINE notify error:", err);
    return { status: "failed" };
  }
}
