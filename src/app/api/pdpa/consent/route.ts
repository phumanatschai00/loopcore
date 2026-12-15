import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { PDPA_POLICY_VERSION } from "@/lib/pdpa";

const consentSchema = z.object({
  consentScope: z.enum(["necessary_only", "all"]),
  analyticsAccepted: z.boolean(),
  policyVersion: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .optional()
    .default(PDPA_POLICY_VERSION),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = consentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid PDPA consent payload" },
        { status: 400 }
      );
    }

    const sessionUser = await getSessionUser();
    const forwardedFor = req.headers.get("x-forwarded-for");
    const ipAddress =
      (forwardedFor ? forwardedFor.split(",")[0]?.trim() : null) ||
      req.headers.get("x-real-ip") ||
      null;
    const userAgent = req.headers.get("user-agent") || null;

    const inserted = await queryOne<{ id: string; created_at: string }>(
      `INSERT INTO pdpa_consents (
         user_id,
         consent_scope,
         analytics_accepted,
         policy_version,
         ip_address,
         user_agent
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, created_at`,
      [
        sessionUser?.id ?? null,
        parsed.data.consentScope,
        parsed.data.analyticsAccepted,
        parsed.data.policyVersion,
        ipAddress,
        userAgent,
      ]
    );

    return NextResponse.json({
      ok: true,
      id: inserted?.id ?? null,
      createdAt: inserted?.created_at ?? null,
    });
  } catch (err) {
    console.error("PDPA consent POST error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกความยินยอม PDPA ได้" },
      { status: 500 }
    );
  }
}
