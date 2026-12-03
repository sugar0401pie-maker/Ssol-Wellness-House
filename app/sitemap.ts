import type { MetadataRoute } from "next";
import { appEntries } from "@/lib/seo/sitemapEntries";

// 쏠마을 글·댓글이 계속 생기므로 10분마다 새로 만든다(2026-11-30 한 시간 → 12-03 IndexNow와 맞추려고 10분).
// 2026-12-03(요청문 v1.1): 모든 주소에 lastmod(내용이 실제로 바뀐 시각 — 규칙은 lib/seo/lastmod.ts). changefreq·priority는 Bing이 안 써서 뺐다.
// 본문이 없는 고민 가이드는 넣지 않는다. 고민우체국 편지는 검색 원본이 www라 여기 없다.
export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await appEntries()).map((e) => ({ url: e.url, lastModified: e.lastmod }));
}
