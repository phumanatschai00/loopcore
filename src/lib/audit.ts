import { query } from "./db";
import type { SessionUser } from "./auth";

export async function recordAuditLog(params: {
  actor?: SessionUser | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string | null;
}) {
  try {
    await query(
      `INSERT INTO audit_logs
       (actor_user_id, actor_email, actor_role, action, entity_type, entity_id, before_data, after_data, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        params.actor?.id ?? null,
        params.actor?.email ?? "system",
        params.actor?.roleCode ?? "system",
        params.action,
        params.entityType,
        params.entityId ?? null,
        params.beforeData ? JSON.stringify(params.beforeData) : null,
        params.afterData ? JSON.stringify(params.afterData) : null,
        params.ipAddress ?? null,
      ]
    );
  } catch (err) {
    console.error("Failed to record audit log:", err);
  }
}

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type?: "order" | "repair" | "trade_in" | "stock" | "system";
  linkUrl?: string;
}) {
  try {
    await query(
      `INSERT INTO notifications (user_id, title, message, type, link_url)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        params.userId,
        params.title,
        params.message,
        params.type ?? "system",
        params.linkUrl ?? "/account",
      ]
    );
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}

export async function notifyStaffRoles(
  roleCodes: string[],
  title: string,
  message: string,
  type: "order" | "repair" | "trade_in" | "stock" | "system",
  linkUrl: string
) {
  try {
    const staffUsers = await query<{ id: string }>(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.code = ANY($1::text[]) AND u.is_active = TRUE`,
      [roleCodes]
    );
    for (const staff of staffUsers) {
      await createNotification({
        userId: staff.id,
        title,
        message,
        type,
        linkUrl,
      });
    }
  } catch (err) {
    console.error("Failed to notify staff:", err);
  }
}
