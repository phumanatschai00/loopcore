import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import {
  PAYMENT_ACCOUNT_DEFAULTS,
  STORE_CONTACT_DEFAULTS,
} from "@/lib/standards";

export async function GET() {
  try {
    const rows = await query<{ key: string; value: Record<string, unknown> }>(
      "SELECT key, value FROM settings WHERE key IN ('site_identity', 'payment_accounts', 'shipping_config')"
    );
    const map: Record<string, Record<string, unknown>> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }

    return NextResponse.json({
      siteIdentity: {
        ...STORE_CONTACT_DEFAULTS,
        ...(map.site_identity || {}),
      },
      paymentAccounts: {
        ...PAYMENT_ACCOUNT_DEFAULTS,
        ...(map.payment_accounts || {}),
      },
      shippingConfig: map.shipping_config || {
        standard_fee: 120,
        free_shipping_threshold: 3000,
        express_fee: 250,
      },
    });
  } catch (err) {
    console.error("Store config GET error:", err);
    return NextResponse.json({
      siteIdentity: STORE_CONTACT_DEFAULTS,
      paymentAccounts: PAYMENT_ACCOUNT_DEFAULTS,
      shippingConfig: {
        standard_fee: 120,
        free_shipping_threshold: 3000,
        express_fee: 250,
      },
    });
  }
}
