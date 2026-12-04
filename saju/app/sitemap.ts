import type { MetadataRoute } from "next";
import { TEST_SLUGS, flowPath } from "@/lib/tests";

// 검색엔진에 알려 줄 공개 주소(대표님 2026-12-04): 네 테스트 첫 화면 + 살 소개 + 약관. 결과·결제·로그인·관리자 화면은 넣지 않는다.
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://saju.ssolwellnesshouse.com").replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [...TEST_SLUGS.map((s) => flowPath(s)), "/about-sal/1", "/legal"];
  return [...new Set(pages)].map((p) => ({ url: p === "/" ? SITE : `${SITE}${p}`, changeFrequency: "weekly", priority: p === "/" ? 1 : 0.8 }));
}
