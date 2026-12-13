import { NextRequest, NextResponse } from "next/server";
import { getProductsCatalog } from "@/lib/store-queries";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await getProductsCatalog({
      category: sp.get("category") || "",
      condition: sp.get("condition") || "",
      grade: sp.get("grade") || "",
      socket: sp.get("socket")?.trim() || "",
      ramType: sp.get("ramType")?.trim() || "",
      brand: sp.get("brand")?.trim() || "",
      search: sp.get("search")?.trim() || "",
      pcRole: sp.get("pcRole") || "",
      sort: sp.get("sort") || "popular",
      inStock: sp.get("inStock") === "true",
      minPrice: Number(sp.get("minPrice") || 0),
      maxPrice: Number(sp.get("maxPrice") || 0),
      ids: sp.get("ids") || "",
      page: Number(sp.get("page") || 1),
      limit: Number(sp.get("limit") || 24),
    });
    return NextResponse.json(data);
  } catch (err) {
    console.error("Products GET error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายการสินค้าได้" },
      { status: 500 }
    );
  }
}
