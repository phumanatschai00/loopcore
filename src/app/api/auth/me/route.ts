import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, unreadNotifications: 0, wishlistIds: [] });
  }

  const notifRow = await queryOne<{ cnt: number }>(
    "SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND is_read = FALSE",
    [user.id]
  );

  let wishlistIds: string[] = [];
  if (user.customerId) {
    const wishRows = await query<{ product_id: string }>(
      "SELECT product_id FROM wishlists WHERE customer_id = $1",
      [user.customerId]
    );
    wishlistIds = wishRows.map((r) => r.product_id);
  }

  return NextResponse.json({
    user,
    unreadNotifications: notifRow?.cnt ?? 0,
    wishlistIds,
  });
}
