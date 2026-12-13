"use client";

import React, { useEffect, useState } from "react";
import { FileText, Plus, Star, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";

export default function AdminCmsPage() {
  const { t } = useApp();
  const [banners, setBanners] = useState<Array<{ id: string; title_th: string; placement: string; is_active: boolean }>>([]);
  const [articles, setArticles] = useState<Array<{ id: string; title_th: string; category: string; is_published: boolean }>>([]);
  const [faqs, setFaqs] = useState<Array<{ id: string; question_th: string; is_active: boolean }>>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; reviewer_name: string; rating: number; title: string; is_approved: boolean; is_featured: boolean }>>([]);

  const [heroTitle, setHeroTitle] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState("");
  const [promoTitle, setPromoTitle] = useState("");

  const [artTitle, setArtTitle] = useState("");
  const [artExcerpt, setArtExcerpt] = useState("");
  const [artContent, setArtContent] = useState("");

  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");

  const loadData = async () => {
    const res = await fetch("/api/admin/cms");
    if (res.ok) {
      const d = await res.json();
      setBanners(d.banners || []);
      setArticles(d.articles || []);
      setFaqs(d.faqs || []);
      setReviews(d.reviews || []);
      const hc = d.settings?.homepage_copy || {};
      setHeroTitle(hc.hero_title_th || "");
      setHeroSubtitle(hc.hero_subtitle_th || "");
      setPromoTitle(hc.monthly_promo_title || "");
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/cms")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setBanners(d.banners || []);
        setArticles(d.articles || []);
        setFaqs(d.faqs || []);
        setReviews(d.reviews || []);
        const hc = d.settings?.homepage_copy || {};
        setHeroTitle(hc.hero_title_th || "");
        setHeroSubtitle(hc.hero_subtitle_th || "");
        setPromoTitle(hc.monthly_promo_title || "");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveHomepageCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "settings",
        key: "homepage_copy",
        value: {
          hero_title_th: heroTitle,
          hero_subtitle_th: heroSubtitle,
          monthly_promo_title: promoTitle,
        },
      }),
    });
    const d = await res.json();
    if (res.ok) toast.success(d.message);
  };

  const addArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "article",
        titleTh: artTitle,
        excerpt: artExcerpt,
        content: artContent,
      }),
    });
    if (res.ok) {
      toast.success(t("เพิ่มบทความสำเร็จ", "Article published"));
      setArtTitle("");
      setArtExcerpt("");
      setArtContent("");
      loadData();
    }
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "faq", questionTh: faqQ, answerTh: faqA }),
    });
    if (res.ok) {
      toast.success(t("เพิ่ม FAQ สำเร็จ", "FAQ added"));
      setFaqQ("");
      setFaqA("");
      loadData();
    }
  };

  const toggleItem = async (kind: string, id: string, payload: Record<string, unknown>) => {
    await fetch("/api/admin/cms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, ...payload }),
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <FileText className="w-6 h-6 text-[var(--grade-b-text)]" />
          {t("จัดการเนื้อหาเว็บไซต์ (Website CMS)", "Website Content Management")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {t("แก้ไขข้อความหน้าแรก Banner บทความ/ข่าวสาร FAQ และอนุมัติรีวิวลูกค้าได้ทันทีโดยไม่ต้องแก้โค้ด", "Update homepage headlines, banners, articles, FAQs, and moderate customer reviews live")}
        </p>
      </div>

      {/* Homepage Copy Editor */}
      <form onSubmit={saveHomepageCopy} className="loop-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-[var(--text)] text-base">{t("ข้อความหน้าแรก (Homepage Copy)", "Homepage Headlines & Promo Text")}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="text-[var(--text-muted)]">Hero Title (TH)</label>
            <input value={heroTitle} onChange={(e) => setHeroTitle(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
          </div>
          <div>
            <label className="text-[var(--text-muted)]">Monthly Promo Headline</label>
            <input value={promoTitle} onChange={(e) => setPromoTitle(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
          </div>
        </div>
        <textarea rows={2} value={heroSubtitle} onChange={(e) => setHeroSubtitle(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs text-[var(--text)]" />
        <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-bold cursor-pointer">
          {t("บันทึกข้อความหน้าแรก", "Publish Homepage Copy")}
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Articles */}
        <div className="loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-[var(--text)] text-sm">{t("บทความ & ข่าวสาร", "Articles & Tech Guides")}</h2>
          <form onSubmit={addArticle} className="space-y-2 text-xs bg-[var(--bg)] p-3.5 rounded-xl border border-[var(--border)]">
            <input required value={artTitle} onChange={(e) => setArtTitle(e.target.value)} placeholder="หัวข้อบทความ..." className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
            <input value={artExcerpt} onChange={(e) => setArtExcerpt(e.target.value)} placeholder="คำโปรยสั้น..." className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
            <textarea rows={2} required value={artContent} onChange={(e) => setArtContent(e.target.value)} placeholder="เนื้อหาบทความ..." className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> {t("เผยแพร่บทความ", "Publish")}
            </button>
          </form>
          <div className="space-y-2 text-xs">
            {articles.map((a) => (
              <div key={a.id} className="flex justify-between items-center bg-[var(--bg)] p-3 rounded-xl">
                <span className="font-semibold text-[var(--text)] truncate pr-2">{a.title_th}</span>
                <button type="button" onClick={() => toggleItem("article", a.id, { isActive: !a.is_published })} className={`px-2.5 py-0.5 rounded-full font-bold cursor-pointer ${a.is_published ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]" : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"}`}>
                  {a.is_published ? "PUBLISHED" : "HIDDEN"}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* FAQs & Reviews */}
        <div className="space-y-5">
          <div className="loop-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-[var(--text)] text-sm">{t("คำถามที่พบบ่อย (FAQ)", "FAQs")}</h2>
            <form onSubmit={addFaq} className="space-y-2 text-xs bg-[var(--bg)] p-3.5 rounded-xl border border-[var(--border)]">
              <input required value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="คำถาม..." className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
              <input required value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="คำตอบ..." className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
              <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold inline-flex items-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> {t("เพิ่ม FAQ", "Add FAQ")}
              </button>
            </form>
            <div className="space-y-2 text-xs">
              {faqs.map((f) => (
                <div key={f.id} className="flex justify-between items-center bg-[var(--bg)] p-3 rounded-xl">
                  <span className="truncate pr-2 text-[var(--text)]">{f.question_th}</span>
                  <button type="button" onClick={() => toggleItem("faq", f.id, { isActive: !f.is_active })} className={`px-2.5 py-0.5 rounded-full font-bold cursor-pointer ${f.is_active ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]" : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"}`}>
                    {f.is_active ? "ON" : "OFF"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="loop-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-[var(--text)] text-sm flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[var(--grade-c-text)]" />
              {t("จัดการรีวิวลูกค้า", "Customer Review Moderation")}
            </h2>
            <div className="space-y-2 text-xs max-h-56 overflow-y-auto">
              {reviews.map((r) => (
                <div key={r.id} className="flex justify-between items-center bg-[var(--bg)] p-3 rounded-xl gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--text)] truncate">{r.title} ({r.rating}★)</div>
                    <div className="text-[var(--text-muted)]">{r.reviewer_name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleItem("review", r.id, { isApproved: !r.is_approved, isFeatured: r.is_featured })}
                    className={`px-2.5 py-0.5 rounded-full font-bold shrink-0 cursor-pointer ${r.is_approved ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]" : "bg-[var(--danger-bg)] text-[var(--danger-text)]"}`}
                  >
                    <CheckCircle2 className="w-3 h-3 inline mr-1" />
                    {r.is_approved ? "APPROVED" : "HIDDEN"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Banners quick toggle */}
      <div className="loop-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-[var(--text)] text-sm">Banners</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {banners.map((b) => (
            <div key={b.id} className="flex justify-between items-center bg-[var(--bg)] p-3 rounded-xl">
              <span>{b.title_th} ({b.placement})</span>
              <button type="button" onClick={() => toggleItem("banner", b.id, { isActive: !b.is_active })} className={`px-2.5 py-0.5 rounded-full font-bold cursor-pointer ${b.is_active ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]" : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"}`}>
                {b.is_active ? "ACTIVE" : "OFF"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
