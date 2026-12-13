import React, { Suspense } from "react";
import type { Metadata } from "next";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { CompareBar } from "@/components/product/CompareBar";
import { DEFAULT_FILTERS, type FilterState } from "@/components/shared/FilterPanel";
import { CertifiedClient } from "@/components/certified/CertifiedClient";
import { getProductsCatalog, type ProductsCatalogData } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: "LOOP Certified มาตรฐานตรวจ 32 จุด | LOOPCORE",
  description:
    "สินค้ามือสอง LOOP Certified ผ่านการทดสอบในห้อง Lab 32 จุด และ Burn-in 24 ชม. ระบุเกรด A/B/C และ Clearance ตามจริง พร้อมรับประกันร้านชัดเจน",
  openGraph: {
    title: "LOOP Certified มาตรฐานตรวจ 32 จุด | LOOPCORE",
    description:
      "สินค้ามือสอง LOOP Certified ผ่านการทดสอบในห้อง Lab 32 จุด และ Burn-in 24 ชม. ระบุเกรด A/B/C และ Clearance ตามจริง พร้อมรับประกันร้านชัดเจน",
    url: `${BASE_URL}/certified`,
    type: "website",
  },
};

const certifiedJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "LOOP Certified มาตรฐานตรวจ 32 จุด | LOOPCORE",
  url: `${BASE_URL}/certified`,
  description:
    "สินค้ามือสอง LOOP Certified ผ่านการทดสอบในห้อง Lab 32 จุด และ Burn-in 24 ชม. ระบุเกรด A/B/C และ Clearance ตามจริง พร้อมรับประกันร้านชัดเจน",
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "หน้าแรก", item: `${BASE_URL}/` },
    { "@type": "ListItem", position: 2, name: "LOOP Certified", item: `${BASE_URL}/certified` },
  ],
};

function strParam(val: string | string[] | undefined): string {
  if (typeof val === "string") return val;
  if (Array.isArray(val)) return val[0] ?? "";
  return "";
}

export default async function CertifiedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const gradeParam = strParam(sp.grade) || "all";
  const condition = gradeParam === "Clearance" ? "clearance" : "used_certified";

  const initialFilters: FilterState = {
    ...DEFAULT_FILTERS,
    condition,
    grade: gradeParam,
    category: strParam(sp.category) || "all",
    socket: strParam(sp.socket) || "all",
    ramType: strParam(sp.ramType) || "all",
    brand: strParam(sp.brand) || "all",
    search: strParam(sp.search) || "",
    minPrice: strParam(sp.minPrice) || "",
    maxPrice: strParam(sp.maxPrice) || "",
    inStockOnly: strParam(sp.inStock) === "true",
  };

  const fallbackData: ProductsCatalogData = {
    products: [],
    categories: [],
    facets: { brands: [], sockets: [], ramTypes: ["DDR5", "DDR4"] },
    pagination: { total: 0, page: 1, limit: 40, totalPages: 1 },
  };

  let data: ProductsCatalogData = fallbackData;
  try {
    data = await getProductsCatalog({
      condition: initialFilters.condition,
      grade: initialFilters.grade !== "all" ? initialFilters.grade : undefined,
      category: initialFilters.category !== "all" ? initialFilters.category : undefined,
      socket: initialFilters.socket !== "all" ? initialFilters.socket : undefined,
      ramType: initialFilters.ramType !== "all" ? initialFilters.ramType : undefined,
      brand: initialFilters.brand !== "all" ? initialFilters.brand : undefined,
      search: initialFilters.search.trim() || undefined,
      minPrice: initialFilters.minPrice ? Number(initialFilters.minPrice) : undefined,
      maxPrice: initialFilters.maxPrice ? Number(initialFilters.maxPrice) : undefined,
      inStock: initialFilters.inStockOnly || undefined,
      limit: 40,
    });
  } catch {
    data = fallbackData;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(certifiedJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <StoreNavbar />
      <Suspense fallback={null}>
        <CertifiedClient initialFilters={initialFilters} initialData={data} />
      </Suspense>
      <CompareBar />
      <StoreFooter />
    </div>
  );
}
