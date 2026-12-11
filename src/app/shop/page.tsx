import React, { Suspense } from "react";
import type { Metadata } from "next";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { CompareBar } from "@/components/product/CompareBar";
import { DEFAULT_FILTERS, type FilterState } from "@/components/shared/FilterPanel";
import { ShopClient } from "@/components/shop/ShopClient";
import { getProductsCatalog, type ProductsCatalogData } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: "สินค้าทั้งหมด | LOOPCORE",
  description:
    "ค้นหาและกรองสินค้าใหม่ สินค้ามือสอง LOOP Certified เกรด A/B/C และ Clearance ตาม Socket ชนิด RAM และช่วงราคา",
  openGraph: {
    title: "สินค้าทั้งหมด | LOOPCORE",
    description:
      "ค้นหาและกรองสินค้าใหม่ สินค้ามือสอง LOOP Certified เกรด A/B/C และ Clearance ตาม Socket ชนิด RAM และช่วงราคา",
    url: `${BASE_URL}/shop`,
    type: "website",
  },
};

const shopJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "สินค้าทั้งหมด | LOOPCORE",
  url: `${BASE_URL}/shop`,
  description:
    "ค้นหาและกรองสินค้าใหม่ สินค้ามือสอง LOOP Certified เกรด A/B/C และ Clearance ตาม Socket ชนิด RAM และช่วงราคา",
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "หน้าแรก", item: `${BASE_URL}/` },
    { "@type": "ListItem", position: 2, name: "สินค้าทั้งหมด", item: `${BASE_URL}/shop` },
  ],
};

function strParam(val: string | string[] | undefined): string {
  if (typeof val === "string") return val;
  if (Array.isArray(val)) return val[0] ?? "";
  return "";
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;

  const initialFilters: FilterState = {
    ...DEFAULT_FILTERS,
    category: strParam(sp.category) || "all",
    condition: strParam(sp.condition) || "all",
    grade: strParam(sp.grade) || "all",
    socket: strParam(sp.socket) || "all",
    ramType: strParam(sp.ramType) || "all",
    brand: strParam(sp.brand) || "all",
    search: strParam(sp.search) || "",
    minPrice: strParam(sp.minPrice) || "",
    maxPrice: strParam(sp.maxPrice) || "",
    inStockOnly: strParam(sp.inStock) === "true",
  };

  const initialSort = strParam(sp.sort) || "popular";
  const initialPage = Math.max(1, Number(strParam(sp.page)) || 1);

  const fallbackData: ProductsCatalogData = {
    products: [],
    categories: [],
    facets: { brands: [], sockets: [], ramTypes: ["DDR5", "DDR4"] },
    pagination: { total: 0, page: initialPage, limit: 12, totalPages: 1 },
  };

  let data: ProductsCatalogData = fallbackData;
  try {
    data = await getProductsCatalog({
      category: initialFilters.category !== "all" ? initialFilters.category : undefined,
      condition: initialFilters.condition !== "all" ? initialFilters.condition : undefined,
      grade: initialFilters.grade !== "all" ? initialFilters.grade : undefined,
      socket: initialFilters.socket !== "all" ? initialFilters.socket : undefined,
      ramType: initialFilters.ramType !== "all" ? initialFilters.ramType : undefined,
      brand: initialFilters.brand !== "all" ? initialFilters.brand : undefined,
      search: initialFilters.search.trim() || undefined,
      minPrice: initialFilters.minPrice ? Number(initialFilters.minPrice) : undefined,
      maxPrice: initialFilters.maxPrice ? Number(initialFilters.maxPrice) : undefined,
      inStock: initialFilters.inStockOnly || undefined,
      sort: initialSort,
      page: initialPage,
      limit: 12,
    });
  } catch {
    data = fallbackData;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(shopJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <StoreNavbar />
      <Suspense fallback={null}>
        <ShopClient
          initialFilters={initialFilters}
          initialSort={initialSort}
          initialPage={initialPage}
          initialData={data}
        />
      </Suspense>
      <CompareBar />
      <StoreFooter />
    </div>
  );
}
