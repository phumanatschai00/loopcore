import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireStaffPermission("cms.manage");
  if (auth.error) return auth.error;

  const [banners, articles, faqs, reviews, settingsRows] = await Promise.all([
    query("SELECT * FROM cms_banners ORDER BY sort_order ASC, created_at DESC"),
    query("SELECT * FROM cms_articles ORDER BY published_at DESC"),
    query("SELECT * FROM cms_faqs ORDER BY sort_order ASC"),
    query("SELECT r.*, p.name_th AS product_name_th FROM reviews r LEFT JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC"),
    query("SELECT key, value FROM settings WHERE key IN ('site_identity', 'homepage_copy')"),
  ]);

  const settings: Record<string, unknown> = {};
  for (const r of settingsRows) settings[r.key] = r.value;

  return NextResponse.json({ banners, articles, faqs, reviews, settings });
}

export async function POST(req: NextRequest) {
  const auth = await requireStaffPermission("cms.manage");
  if (auth.error) return auth.error;

  const body = await req.json();

  if (body.kind === "banner") {
    await query(
      `INSERT INTO cms_banners (title, title_th, subtitle, subtitle_th, cta_label, cta_url, image_url, placement, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        body.title || body.titleTh,
        body.titleTh || body.title,
        body.subtitle || "",
        body.subtitleTh || "",
        body.ctaLabel || "เลือกซื้อสินค้า",
        body.ctaUrl || "/shop",
        body.imageUrl || "/images/hero-pc.jpg",
        body.placement || "hero",
        Number(body.sortOrder || 1),
      ]
    );
    return NextResponse.json({ message: "เพิ่ม Banner สำเร็จ" });
  }

  if (body.kind === "article") {
    const slug = `${(body.title || "article").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;
    await query(
      `INSERT INTO cms_articles (slug, title, title_th, excerpt, content, category, cover_image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        slug,
        body.title || body.titleTh,
        body.titleTh || body.title,
        body.excerpt || "",
        body.content || "",
        body.category || "Tech Guide",
        body.coverImageUrl || "/images/hero-pc.jpg",
      ]
    );
    return NextResponse.json({ message: "เผยแพร่บทความสำเร็จ" });
  }

  if (body.kind === "faq") {
    await query(
      `INSERT INTO cms_faqs (question, question_th, answer, answer_th, category, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        body.question || body.questionTh,
        body.questionTh,
        body.answer || body.answerTh,
        body.answerTh,
        body.category || "General",
        Number(body.sortOrder || 10),
      ]
    );
    return NextResponse.json({ message: "เพิ่ม FAQ สำเร็จ" });
  }

  if (body.kind === "settings") {
    await query(
      `INSERT INTO settings (key, value, category, updated_at)
       VALUES ($1, $2, 'cms', NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [body.key, JSON.stringify(body.value)]
    );
    await recordAuditLog({
      actor: auth.user,
      action: "CMS_SETTINGS_UPDATED",
      entityType: "settings",
      entityId: body.key,
    });
    return NextResponse.json({ message: "บันทึกการตั้งค่าเนื้อหาเว็บไซต์แล้ว" });
  }

  return NextResponse.json({ error: "Unsupported CMS kind" }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("cms.manage");
  if (auth.error) return auth.error;

  const { kind, id, isActive, isApproved, isFeatured } = (await req.json()) as {
    kind: "banner" | "article" | "faq" | "review";
    id: string;
    isActive?: boolean;
    isApproved?: boolean;
    isFeatured?: boolean;
  };

  if (kind === "banner") {
    await query("UPDATE cms_banners SET is_active = $1 WHERE id = $2", [Boolean(isActive), id]);
  } else if (kind === "article") {
    await query("UPDATE cms_articles SET is_published = $1 WHERE id = $2", [Boolean(isActive), id]);
  } else if (kind === "faq") {
    await query("UPDATE cms_faqs SET is_active = $1 WHERE id = $2", [Boolean(isActive), id]);
  } else if (kind === "review") {
    await query(
      "UPDATE reviews SET is_approved = COALESCE($1, is_approved), is_featured = COALESCE($2, is_featured) WHERE id = $3",
      [isApproved ?? null, isFeatured ?? null, id]
    );
  }

  return NextResponse.json({ ok: true });
}
