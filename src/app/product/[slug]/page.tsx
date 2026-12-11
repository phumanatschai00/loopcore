import React from "react";
import type { Metadata } from "next";
import { queryOne } from "@/lib/db";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

interface ProductSeoRow {
  sku: string;
  slug: string;
  name: string;
  name_th: string;
  brand: string;
  short_description: string;
  description: string;
  sale_price: number;
  condition_type: "new" | "used_certified" | "clearance";
  condition_grade: string | null;
  stock_qty: number;
  image_url: string;
}

async function getProductSeo(slug: string): Promise<ProductSeoRow | null> {
  try {
    return await queryOne<ProductSeoRow>(
      `SELECT p.sku, p.slug, p.name, p.name_th, p.brand, p.short_description, p.description,
              p.sale_price::float8 AS sale_price, p.condition_type, p.condition_grade,
              COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
              COALESCE(
                (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1),
                '/images/hardware/cpu.jpg'
              ) AS image_url
       FROM products p
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE p.slug = $1 AND p.is_active = TRUE
       LIMIT 1`,
      [slug]
    );
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const prod = await getProductSeo(slug);
  if (!prod) {
    return {
      title: "ไม่พบสินค้า | LOOPCORE",
      description: "อุปกรณ์คอมพิวเตอร์ใหม่และมือสองผ่านตรวจ Lab 32 จุด จาก LOOPCORE",
    };
  }

  const gradeTag = prod.condition_grade
    ? ` (เกรด ${prod.condition_grade})`
    : prod.condition_type === "new"
      ? " (สินค้าใหม่)"
      : "";
  const title = `${prod.name_th}${gradeTag} — ฿${prod.sale_price.toLocaleString()} | LOOPCORE`;
  const description =
    prod.short_description ||
    prod.description ||
    `${prod.name_th} ผ่านการตรวจมาตรฐาน LOOPCORE Lab 32 จุด พร้อมประกันและจัดส่งทั่วไทย`;
  const imageAbs = prod.image_url.startsWith("http")
    ? prod.image_url
    : `${BASE_URL}${prod.image_url}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: imageAbs }],
      type: "website",
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const prod = await getProductSeo(slug);

  const itemCondition =
    prod?.condition_type === "new"
      ? "https://schema.org/NewCondition"
      : prod?.condition_type === "used_certified"
        ? "https://schema.org/RefurbishedCondition"
        : "https://schema.org/UsedCondition";

  const jsonLd = prod
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: prod.name_th,
        alternateName: prod.name,
        sku: prod.sku,
        brand: {
          "@type": "Brand",
          name: prod.brand,
        },
        description: prod.short_description || prod.description || prod.name_th,
        image: prod.image_url.startsWith("http") ? prod.image_url : `${BASE_URL}${prod.image_url}`,
        offers: {
          "@type": "Offer",
          url: `${BASE_URL}/product/${prod.slug}`,
          priceCurrency: "THB",
          price: prod.sale_price,
          availability:
            prod.stock_qty > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          itemCondition,
        },
      }
    : null;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "หน้าแรก", item: `${BASE_URL}/` },
      { "@type": "ListItem", position: 2, name: "สินค้าทั้งหมด", item: `${BASE_URL}/shop` },
      {
        "@type": "ListItem",
        position: 3,
        name: prod ? prod.name_th : slug,
        item: `${BASE_URL}/product/${prod ? prod.slug : slug}`,
      },
    ],
  };

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProductDetailClient />
    </>
  );
}
