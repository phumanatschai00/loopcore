import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { assertKycCryptoConfig } from "@/lib/kyc-crypto";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbOk = false;
  try {
    const row = await queryOne<{ ok: number }>("SELECT 1 AS ok");
    dbOk = row?.ok === 1;
    if (!dbOk) {
      console.error("[health] Database check returned unexpected result");
    }
  } catch (err) {
    console.error("[health] Database check failed:", err);
  }

  let kycCryptoReady = false;
  try {
    assertKycCryptoConfig();
    kycCryptoReady = true;
  } catch (err) {
    console.error("[health] KYC crypto config check failed:", err);
  }

  if (!dbOk || !kycCryptoReady) {
    return NextResponse.json(
      { status: "fail" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  return NextResponse.json(
    { status: "ok" },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
