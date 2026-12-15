import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { isOAuthLoginEnabledServer } from "@/lib/feature-flags";
import {
  DEFAULT_PDPA_RETENTION_POLICY,
  mergePdpaRetentionPolicy,
} from "@/lib/pdpa";
import {
  PAYMENT_ACCOUNT_DEFAULTS,
  STORE_CONTACT_DEFAULTS,
} from "@/lib/standards";

export async function GET() {
  try {
    const rows = await query<{ key: string; value: Record<string, unknown> }>(
      "SELECT key, value FROM settings WHERE key IN ('site_identity', 'payment_accounts', 'shipping_config', 'checkout_policy', 'pdpa_retention_policy')"
    );
    const map: Record<string, Record<string, unknown>> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }

    const siteIdentity = {
      ...STORE_CONTACT_DEFAULTS,
      ...(map.site_identity || {}),
    };

    const paymentAccounts = {
      ...PAYMENT_ACCOUNT_DEFAULTS,
      ...(map.payment_accounts || {}),
    };

    const pdpaRetentionPolicy = mergePdpaRetentionPolicy(
      map.pdpa_retention_policy
    );

    const rawPolicy = map.checkout_policy || {};
    const allowCouponWithInstallment0 = Boolean(
      rawPolicy.allow_coupon_with_installment_0 ??
        process.env.ALLOW_COUPON_WITH_INSTALLMENT_0 === "true"
    );

    const launchReadiness = {
      storeIdentityConfigured:
        siteIdentity.is_placeholder === false &&
        Boolean(siteIdentity.phone?.trim()) &&
        Boolean(siteIdentity.address?.trim()),
      paymentAccountsConfigured:
        paymentAccounts.is_configured === true &&
        Boolean(
          paymentAccounts.account_number?.trim() ||
            paymentAccounts.promptpay_id?.trim()
        ),
      legalRetentionVerified:
        pdpaRetentionPolicy.legal_retention_verified === true,
    };

    return NextResponse.json({
      siteIdentity,
      paymentAccounts,
      shippingConfig: {
        standard_fee: 120,
        free_shipping_threshold: 3000,
        express_fee: 250,
        cutoff_time: "15:00",
        closed_weekdays: [0],
        holidays: ["2026-12-31"],
        ...(map.shipping_config || {}),
      },
      checkoutPolicy: {
        allow_coupon_with_installment_0: allowCouponWithInstallment0,
      },
      pdpaRetentionPolicy,
      launchReadiness,
      features: {
        oauthLoginEnabled: isOAuthLoginEnabledServer(),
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
        cutoff_time: "15:00",
        closed_weekdays: [0],
        holidays: ["2026-12-31"],
      },
      checkoutPolicy: {
        allow_coupon_with_installment_0:
          process.env.ALLOW_COUPON_WITH_INSTALLMENT_0 === "true",
      },
      pdpaRetentionPolicy: { ...DEFAULT_PDPA_RETENTION_POLICY },
      launchReadiness: {
        storeIdentityConfigured: false,
        paymentAccountsConfigured: false,
        legalRetentionVerified: false,
      },
      features: {
        oauthLoginEnabled: isOAuthLoginEnabledServer(),
      },
    });
  }
}
