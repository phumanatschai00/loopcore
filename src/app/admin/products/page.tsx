"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  Plus,
  Edit3,
  Trash2,
  ShieldCheck,
  Search,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AdminProduct {
  id: string;
  category_id: number;
  category_name_th: string;
  sku: string;
  name: string;
  name_th: string;
  brand: string;
  model: string;
  short_description: string;
  description: string;
  condition_type: "new" | "used_certified";
  condition_grade: "A" | "B" | "C" | null;
  cost_price: number;
  sale_price: number;
  compare_at_price: number | null;
  warranty_days: number;
  is_loop_certified: boolean;
  inspection_score: number | null;
  inspection_summary: string;
  is_featured: boolean;
  is_new_arrival: boolean;
  is_best_seller: boolean;
  is_active: boolean;
  stock_qty: number;
  image_url: string;
}

export default function AdminProductsPage() {
  const { t } = useApp();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; name_th: string }>>([]);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<number>(1);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [nameTh, setNameTh] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [conditionType, setConditionType] = useState<"new" | "used_certified">("new");
  const [conditionGrade, setConditionGrade] = useState<"A" | "B" | "C">("A");
  const [costPrice, setCostPrice] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [warrantyDays, setWarrantyDays] = useState(365);
  const [inspectionScore, setInspectionScore] = useState(95);
  const [inspectionSummary, setInspectionSummary] = useState("");
  const [stockQty, setStockQty] = useState(5);
  const [serialNumber, setSerialNumber] = useState("");
  const [imageUrl, setImageUrl] = useState("/images/hardware/cpu.svg");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);

  const loadData = async () => {
    const res = await fetch("/api/admin/products");
    if (res.ok) {
      const d = await res.json();
      setProducts(d.products || []);
      setCategories(d.categories || []);
      if (d.categories?.[0] && !editingId) setCategoryId(d.categories[0].id);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/products")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setProducts(d.products || []);
        setCategories(d.categories || []);
        if (d.categories?.[0]) setCategoryId(d.categories[0].id);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setSku(`LC-PRD-${Date.now().toString().slice(-4)}`);
    setName("");
    setNameTh("");
    setBrand("");
    setModel("");
    setShortDesc("");
    setConditionType("new");
    setConditionGrade("A");
    setCostPrice(5000);
    setSalePrice(6900);
    setWarrantyDays(365);
    setInspectionScore(95);
    setInspectionSummary("");
    setStockQty(5);
    setSerialNumber("");
    setImageUrl("/images/hardware/cpu.svg");
    setIsFeatured(false);
    setIsNewArrival(true);
    setIsBestSeller(false);
    setModalOpen(true);
  };

  const openEdit = (p: AdminProduct) => {
    setEditingId(p.id);
    setCategoryId(p.category_id);
    setSku(p.sku);
    setName(p.name);
    setNameTh(p.name_th);
    setBrand(p.brand);
    setModel(p.model);
    setShortDesc(p.short_description || "");
    setConditionType(p.condition_type);
    setConditionGrade(p.condition_grade || "A");
    setCostPrice(p.cost_price);
    setSalePrice(p.sale_price);
    setWarrantyDays(p.warranty_days);
    setInspectionScore(p.inspection_score ?? 95);
    setInspectionSummary(p.inspection_summary || "");
    setStockQty(p.stock_qty);
    setImageUrl(p.image_url);
    setIsFeatured(p.is_featured);
    setIsNewArrival(p.is_new_arrival);
    setIsBestSeller(p.is_best_seller);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("bucket", "products");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok) {
      setImageUrl(d.url);
      toast.success("อัปโหลดรูปสินค้าสำเร็จ");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      id: editingId || undefined,
      categoryId: Number(categoryId),
      sku,
      name: name || nameTh,
      nameTh: nameTh || name,
      brand,
      model,
      shortDescription: shortDesc,
      conditionType,
      conditionGrade: conditionType === "used_certified" ? conditionGrade : null,
      costPrice: Number(costPrice),
      salePrice: Number(salePrice),
      warrantyDays: Number(warrantyDays),
      isLoopCertified: conditionType === "used_certified",
      inspectionScore: conditionType === "used_certified" ? Number(inspectionScore) : null,
      inspectionSummary,
      isFeatured,
      isNewArrival,
      isBestSeller,
      stockQty: Number(stockQty),
      imageUrl,
      serialNumber,
    };

    const res = await fetch("/api/admin/products", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Save failed");
    else {
      toast.success(d.message);
      setModalOpen(false);
      loadData();
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm(t("ยืนยันปิดการขายสินค้านี้?", "Archive this product?"))) return;
    const res = await fetch(`/api/admin/products?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(t("ปิดการขายสินค้าเรียบร้อย", "Product archived"));
      loadData();
    }
  };

  const filtered = products.filter(
    (p) =>
      p.is_active &&
      (p.name_th.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase()) ||
        p.brand.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">{t("จัดการสินค้า (Product Catalog)", "Product Management")}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t("เพิ่ม/แก้ไขสินค้าใหม่และสินค้ามือสอง LOOP Certified พร้อมเกรดและประกัน", "Manage new & LOOP Certified products, pricing, grades, and warranties")}</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t("เพิ่มสินค้าใหม่", "Add Product")}
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("ค้นหาชื่อสินค้า, SKU, แบรนด์...", "Search product, SKU, brand...")}
          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-sm text-[var(--text)]"
        />
      </div>

      <div className="loop-glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[var(--text-muted)] text-left">
              <tr>
                <th className="p-3.5">{t("สินค้า", "Product")}</th>
                <th className="p-3.5">{t("หมวดหมู่", "Category")}</th>
                <th className="p-3.5">{t("ประเภท / เกรด", "Condition")}</th>
                <th className="p-3.5 text-right">{t("ต้นทุน", "Cost")}</th>
                <th className="p-3.5 text-right">{t("ราคาขาย", "Price")}</th>
                <th className="p-3.5 text-center">{t("สต็อก", "Stock")}</th>
                <th className="p-3.5 text-right">{t("จัดการ", "Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--surface-elevated)]/60">
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <Image src={p.image_url} alt={p.name_th} width={44} height={44} unoptimized={p.image_url.startsWith("data:") || p.image_url.startsWith("/api/")} className="w-11 h-11 rounded-lg object-cover bg-[var(--bg)]" />
                      <div>
                        <div className="font-semibold text-[var(--text)] line-clamp-1">{p.name_th}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">{p.sku} • {p.warranty_days}D Warranty</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 text-[var(--text-muted)]">{p.category_name_th}</td>
                  <td className="p-3.5">
                    {p.condition_type === "used_certified" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] text-xs font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Certified {p.condition_grade}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] text-xs font-bold">
                        NEW
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-right font-mono text-[var(--text-muted)]">{formatTHB(p.cost_price)}</td>
                  <td className="p-3.5 text-right font-mono font-bold text-[var(--price)]">{formatTHB(p.sale_price)}</td>
                  <td className="p-3.5 text-center font-mono font-bold">{p.stock_qty}</td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openEdit(p)} className="p-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--grade-b-text)] cursor-pointer">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => handleArchive(p.id)} className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)] max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? t("แก้ไขข้อมูลสินค้า", "Edit Product") : t("เพิ่มสินค้าใหม่", "Create New Product")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2 text-xs sm:text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[var(--text-muted)]">SKU *</label>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("หมวดหมู่", "Category")}</label>
                <select value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name_th}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("ชื่อสินค้า (ภาษาไทย) *", "Product Name (TH) *")}</label>
                <input required value={nameTh} onChange={(e) => setNameTh(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("ชื่อสินค้า (English)", "Product Name (EN)")}</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">Brand *</label>
                <input required value={brand} onChange={(e) => setBrand(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">Model *</label>
                <input required value={model} onChange={(e) => setModel(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("ต้นทุน (฿)", "Cost")}</label>
                <input type="number" required value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("ราคาขาย (฿)", "Sale Price")}</label>
                <input type="number" required value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("สต็อกคงเหลือ", "Stock Qty")}</label>
                <input type="number" required value={stockQty} onChange={(e) => setStockQty(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("ประกัน (วัน)", "Warranty (Days)")}</label>
                <input type="number" required min={7} value={warrantyDays} onChange={(e) => setWarrantyDays(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("สถานะสินค้า", "Condition")}</label>
                <select value={conditionType} onChange={(e) => setConditionType(e.target.value as "new" | "used_certified")} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none">
                  <option value="new">{t("สินค้าใหม่ (New)", "New")}</option>
                  <option value="used_certified">LOOP Certified (Used)</option>
                </select>
              </div>
              {conditionType === "used_certified" && (
                <>
                  <div>
                    <label className="text-xs text-[var(--grade-a-text)]">{t("เกรดสภาพ (A/B/C)", "Grade")}</label>
                    <select value={conditionGrade} onChange={(e) => setConditionGrade(e.target.value as "A" | "B" | "C")} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--grade-a)]/40 focus:border-[var(--ring)] focus:outline-none">
                      <option value="A">Grade A (95-100)</option>
                      <option value="B">Grade B (85-94)</option>
                      <option value="C">Grade C (75-84)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[var(--grade-a-text)]">Lab Score (0-100)</label>
                    <input type="number" min={0} max={100} value={inspectionScore} onChange={(e) => setInspectionScore(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--grade-a)]/40 focus:border-[var(--ring)] focus:outline-none font-mono" />
                  </div>
                </>
              )}
            </div>

            {conditionType === "used_certified" && (
              <input
                value={inspectionSummary}
                onChange={(e) => setInspectionSummary(e.target.value)}
                placeholder={t("สรุปผลการทดสอบจาก Lab (เช่น FurMark 67°C, เปลี่ยนซิลิโคนใหม่)...", "Lab inspection summary...")}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none"
              />
            )}

            <div className="flex flex-wrap items-center gap-3">
              <label className="px-3.5 py-2 rounded-lg bg-[var(--bg)] border border-dashed border-[var(--border-strong)] text-xs text-[var(--grade-b-text)] inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                {t("อัปโหลดรูปสินค้า", "Upload Image")}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs font-mono" />
            </div>

            {!editingId && (
              <input
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="Serial Number (Optional)"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
              />
            )}

            <div className="flex flex-wrap gap-5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} /> Featured</label>
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} /> New Arrival</label>
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} /> Best Seller</label>
            </div>

            <button type="submit" className="w-full py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer">
              {t("บันทึกข้อมูลสินค้า", "Save Product")}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
