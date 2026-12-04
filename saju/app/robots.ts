import type { MetadataRoute } from "next";

// 검색엔진 안내(대표님 2026-12-04). 결과·결제·관리자·API는 수집하지 말라고 알린다(실제 보호는 로그인·서버 확인이 맡음).
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://saju.ssolwellnesshouse.com").replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/result/", "/results", "/checkout/", "/login", "/safety", "/share/"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
