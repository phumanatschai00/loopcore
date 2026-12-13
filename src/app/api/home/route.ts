import { NextResponse } from "next/server";
import { getHomePageData } from "@/lib/store-queries";

export async function GET() {
  try {
    const data = await getHomePageData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("Home API error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลหน้าแรกได้" },
      { status: 500 }
    );
  }
}
