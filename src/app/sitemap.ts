import type { MetadataRoute } from "next";
import { query } from "@/lib/db";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = [
    "",
    "/shop",
    "/certified",
    "/pc-builder",
    "/trade-in",
    "/services",
    "/privacy",
    "/terms",
    "/warranty",
  ];

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${BASE_URL}${p || "/"}`,
    lastModified: new Date(),
    changeFrequency: p === "" || p === "/shop" ? "daily" : "weekly",
    priority: p === "" ? 1.0 : 0.8,
  }));

  try {
    const products = await query<{ slug: string; updated_at: string }>(
      "SELECT slug, updated_at FROM products WHERE is_active = TRUE ORDER BY updated_at DESC"
    );
    const productEntries: MetadataRoute.Sitemap = products.map((prod) => ({
      url: `${BASE_URL}/product/${prod.slug}`,
      lastModified: prod.updated_at ? new Date(prod.updated_at) : new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    }));
    return [...staticEntries, ...productEntries];
  } catch {
    return staticEntries;
  }
}
