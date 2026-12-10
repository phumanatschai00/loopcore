import React, { Suspense } from "react";
import type { Metadata } from "next";
import { HomeClient } from "@/components/home/HomeClient";
import { getHomePageData, type HomePageData } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "LOOPCORE — อัปเกรดได้ ไม่ต้องทิ้ง | อุปกรณ์คอมใหม่และมือสองผ่านตรวจ Lab 32 จุด",
  description:
    "ซื้อ-ขายอุปกรณ์คอมพิวเตอร์ใหม่ประกันศูนย์ มือสอง LOOP Certified ผ่านตรวจ Lab 32 จุด จัดสเปกคอมพร้อมเช็กความเข้ากันได้ และเทิร์นของเก่าเป็นเครดิตร้าน",
};

const EMPTY_HOME_DATA: HomePageData = {
  banners: [],
  categories: [],
  featured: [],
  newArrivals: [],
  bestSellers: [],
  certified: [],
  gamingPcs: [],
  promotions: [],
  coupons: [],
  reviews: [],
  articles: [],
  faqs: [],
  settings: {},
};

export default async function HomePage() {
  let data: HomePageData = EMPTY_HOME_DATA;
  try {
    data = await getHomePageData();
  } catch (err) {
    console.error("HomePage SSR error:", err);
  }

  return (
    <Suspense fallback={null}>
      <HomeClient initialData={data} />
    </Suspense>
  );
}
