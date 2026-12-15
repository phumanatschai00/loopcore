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
  Camera,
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

interface ProductPhotoRow {
  id: string;
  url: string;
  alt_text: string;
  is_primary: boolean;
  is_actual_photo: boolean;
  serial_id: string | null;
  serial_number: string | null;
  is_defect_photo: boolean;
  defect_location: string;
  defect_note: string;
  original_size_bytes: number | null;
  compressed_size_bytes: number | null;
}

interface SerialOption {
  id: string;
  serial_number: string;
  status: string;
  condition_grade: string | null;
}

interface UploadCompressionStats {
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  compressed: boolean;
  width: number | null;
  height: number | null;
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

  // Per-unit Serial Photo Manager modal state
  const [photoModalProduct, setPhotoModalProduct] = useState<AdminProduct | null>(null);
  const [unitPhotos, setUnitPhotos] = useState<ProductPhotoRow[]>([]);
  const [unitSerials, setUnitSerials] = useState<SerialOption[]>([]);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoSubmitting, setPhotoSubmitting] = useState(false);
  const [selectedSerialId, setSelectedSerialId] = useState("");
  const [manualSerialNumber, setManualSerialNumber] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoAltText, setPhotoAltText] = useState("");
  const [photoIsPrimary, setPhotoIsPrimary] = useState(false);
  const [photoIsDefect, setPhotoIsDefect] = useState(false);
  const [defectLocation, setDefectLocation] = useState("");
  const [defectNote, setDefectNote] = useState("");
  const [uploadStats, setUploadStats] = useState<UploadCompressionStats | null>(null);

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

  const fetchUnitPhotos = async (productId: string) => {
    setPhotoLoading(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}/images`);
      if (res.ok) {
        const d = await res.json();
        setUnitPhotos(d.images || []);
        setUnitSerials(d.serials || []);
      } else {
        toast.error(t("โหลดรูปภาพสินค้าไม่สำเร็จ", "Failed to load unit photos"));
      }
    } finally {
      setPhotoLoading(false);
    }
  };

  const openPhotoModal = async (p: AdminProduct) => {
    setPhotoModalProduct(p);
    setSelectedSerialId("");
    setManualSerialNumber("");
    setPhotoUrl("");
    setPhotoAltText(p.name_th);
    setPhotoIsPrimary(false);
    setPhotoIsDefect(false);
    setDefectLocation("");
    setDefectNote("");
    setUploadStats(null);
    await fetchUnitPhotos(p.id);
  };

  const handleUnitPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("bucket", "products");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || t("อัปโหลดรูปภาพไม่สำเร็จ", "Upload failed"));
      return;
    }
    setPhotoUrl(d.url);
    setUploadStats({
      originalBytes: d.originalBytes ?? file.size,
      compressedBytes: d.compressedBytes ?? file.size,
      savedPercent: d.savedPercent ?? 0,
      compressed: Boolean(d.compressed),
      width: d.width ?? null,
      height: d.height ?? null,
    });
    toast.success(
      d.compressed
        ? `บีบอัดเป็น WebP สำเร็จ (ลดลง ${d.savedPercent ?? 0}%)`
        : "อัปโหลดรูปภาพสำเร็จ"
    );
  };

  const handleAddUnitPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoModalProduct) return;
    if (!photoUrl.trim()) {
      toast.error(t("กรุณาอัปโหลดหรือระบุ URL รูปภาพ", "Please upload or enter an image URL"));
      return;
    }
    if (photoIsDefect && !defectLocation.trim()) {
      toast.error(t("กรุณาระบุตำแหน่งตำหนิ", "Defect location is required"));
      return;
    }
    setPhotoSubmitting(true);
    try {
      const res = await fetch(`/api/admin/products/${photoModalProduct.id}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: photoUrl.trim(),
          altText: photoAltText.trim() || photoModalProduct.name_th,
          serialId: selectedSerialId || null,
          serialNumber: selectedSerialId ? null : manualSerialNumber.trim() || null,
          isPrimary: photoIsPrimary,
          isActualPhoto: !photoUrl.trim().startsWith("/images/hardware/"),
          isDefectPhoto: photoIsDefect,
          defectLocation: photoIsDefect ? defectLocation.trim() : "",
          defectNote: photoIsDefect ? defectNote.trim() : "",
          originalSizeBytes: uploadStats?.originalBytes ?? null,
          compressedSizeBytes: uploadStats?.compressedBytes ?? null,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || t("บันทึกรูปภาพไม่สำเร็จ", "Failed to save photo"));
        return;
      }
      toast.success(d.message || t("เพิ่มรูปภาพเรียบร้อยแล้ว", "Photo added"));
      setPhotoUrl("");
      setPhotoIsDefect(false);
      setDefectLocation("");
      setDefectNote("");
      setUploadStats(null);
      await fetchUnitPhotos(photoModalProduct.id);
      loadData();
    } finally {
      setPhotoSubmitting(false);
    }
  };

  const handleDeleteUnitPhoto = async (imageId: string) => {
    if (!photoModalProduct) return;
    const res = await fetch(
      `/api/admin/products/${photoModalProduct.id}/images?imageId=${imageId}`,
      { method: "DELETE" }
    );
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || t("ลบรูปภาพไม่สำเร็จ", "Failed to delete photo"));
      return;
    }
    toast.success(d.message || t("ลบรูปภาพเรียบร้อยแล้ว", "Photo deleted"));
    await fetchUnitPhotos(photoModalProduct.id);
    loadData();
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
                      <button
                        type="button"
                        onClick={() => openPhotoModal(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--text)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {t("รูปจริง/Serial", "Real/Serial")}
                      </button>
                      <button type="button" onClick={() => openEdit(p)} className="p-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--grade-b-text)] cursor-pointer">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => handleArchive(p.id)} className="p-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--grade-c-text)] cursor-pointer">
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

      {/* Per-Unit Serial Photo Manager Dialog */}
      <Dialog
        open={Boolean(photoModalProduct)}
        onOpenChange={(open) => {
          if (!open) setPhotoModalProduct(null);
        }}
      >
        <DialogContent className="max-w-3xl bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)] max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {t("จัดการรูปจริง / Serial", "Serial & Real Photo Manager")} — {photoModalProduct?.sku}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleAddUnitPhoto} className="space-y-4 pt-2 text-xs sm:text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[var(--text-muted)]">
                  {t("เลือก Serial จากสต็อก (inventory_serials)", "Select Inventory Serial")}
                </label>
                <select
                  value={selectedSerialId}
                  onChange={(e) => setSelectedSerialId(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
                >
                  <option value="">{t("-- ไม่ผูก Serial / ระบุเอง --", "-- Optional / Manual S/N --")}</option>
                  {unitSerials.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.serial_number} ({s.status})
                    </option>
                  ))}
                </select>
              </div>
              {!selectedSerialId && (
                <div>
                  <label className="text-xs text-[var(--text-muted)]">
                    {t("หรือระบุ Serial Number เอง", "Or Manual Serial Number")}
                  </label>
                  <input
                    value={manualSerialNumber}
                    onChange={(e) => setManualSerialNumber(e.target.value)}
                    placeholder="S/N..."
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="px-3.5 py-2 rounded-lg bg-[var(--bg)] border border-dashed border-[var(--border-strong)] text-xs text-[var(--grade-b-text)] inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                {t("อัปโหลดรูปจาก Lab (บีบอัด WebP อัตโนมัติ)", "Upload Lab Photo (Auto WebP)")}
                <input type="file" accept="image/*" onChange={handleUnitPhotoUpload} className="hidden" />
              </label>
              <input
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="/api/uploads/products/..."
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs font-mono"
              />
            </div>

            {uploadStats && (
              <div className="rounded-lg bg-[var(--bg)] border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-muted)] flex flex-wrap gap-3">
                <span>
                  {t("ขนาดเดิม", "Original")}: {(uploadStats.originalBytes / 1024).toFixed(1)} KB
                </span>
                <span>
                  {t("หลังบีบอัด", "Compressed")}: {(uploadStats.compressedBytes / 1024).toFixed(1)} KB
                </span>
                <span className="text-[var(--grade-a-text)] font-medium">
                  {t("ประหยัด", "Saved")}: {uploadStats.savedPercent}%
                </span>
                {uploadStats.width && uploadStats.height && (
                  <span>
                    {uploadStats.width}×{uploadStats.height}px
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("คำอธิบายมุมภาพ", "Alt / Angle Label")}</label>
                <input
                  value={photoAltText}
                  onChange={(e) => setPhotoAltText(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-5 pt-5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={photoIsPrimary}
                    onChange={(e) => setPhotoIsPrimary(e.target.checked)}
                  />
                  {t("ตั้งเป็นรูปหลัก", "Primary Photo")}
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={photoIsDefect}
                    onChange={(e) => setPhotoIsDefect(e.target.checked)}
                  />
                  {t("เป็นรูปตำหนิ", "Defect Photo")}
                </label>
              </div>
            </div>

            {photoIsDefect && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                <div>
                  <label className="text-xs text-[var(--grade-c-text)]">
                    {t("ตำแหน่งตำหนิ *", "Defect Location *")}
                  </label>
                  <input
                    required
                    value={defectLocation}
                    onChange={(e) => setDefectLocation(e.target.value)}
                    placeholder={t("เช่น ขอบเฟรมด้านขวา / พอร์ต HDMI", "e.g. Right frame edge")}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">
                    {t("รายละเอียดตำหนิ", "Defect Note")}
                  </label>
                  <input
                    value={defectNote}
                    onChange={(e) => setDefectNote(e.target.value)}
                    placeholder={t("เช่น รอยขนแมวเล็กน้อย ไม่มีผลต่อการใช้งาน", "e.g. Minor hairline scratch")}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={photoSubmitting}
              className="w-full py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer disabled:opacity-60"
            >
              {photoSubmitting ? t("กำลังบันทึก...", "Saving...") : t("เพิ่มรูปภาพรายการนี้", "Add Unit Photo")}
            </button>
          </form>

          <div className="border-t border-[var(--border)] pt-4 space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-muted)]">
              {t("รูปภาพทั้งหมดของสินค้านี้", "Existing Product Photos")} ({unitPhotos.length})
            </h3>
            {photoLoading ? (
              <div className="text-xs text-[var(--text-muted)] py-4">{t("กำลังโหลด...", "Loading...")}</div>
            ) : unitPhotos.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] py-4">{t("ยังไม่มีรูปภาพ", "No photos yet")}</div>
            ) : (
              <div className="space-y-2">
                {unitPhotos.map((img) => (
                  <div
                    key={img.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Image
                        src={img.url}
                        alt={img.alt_text || "unit photo"}
                        width={56}
                        height={44}
                        unoptimized={img.url.startsWith("data:") || img.url.startsWith("/api/")}
                        className="w-14 h-11 rounded-lg object-cover bg-[var(--surface)] shrink-0"
                      />
                      <div className="min-w-0 space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {img.is_primary && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] font-medium">
                              Primary
                            </span>
                          )}
                          {img.is_actual_photo && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] font-medium">
                              Lab Photo
                            </span>
                          )}
                          {img.serial_number && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] font-mono">
                              S/N: {img.serial_number}
                            </span>
                          )}
                          {img.is_defect_photo && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] font-medium">
                              {t("ตำหนิ", "Defect")}: {img.defect_location}
                            </span>
                          )}
                        </div>
                        <div className="text-[var(--text-muted)] truncate font-mono">{img.url}</div>
                        {img.defect_note && (
                          <div className="text-[var(--text-muted)] truncate">{img.defect_note}</div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteUnitPhoto(img.id)}
                      className="p-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--grade-c-text)] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
