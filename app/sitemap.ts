import type { MetadataRoute } from "next";
import { PUBLIC_PATHS, SITE_URL } from "@/lib/seo/paths";
import { STARTER_GUIDES } from "@/lib/board/data";
import { sitemapPosts } from "@/lib/community/read";

// 쏠마을 글이 새로 생기므로 한 시간마다 새로 만든다(2026-11-30).
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = PUBLIC_PATHS.map((path) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    changeFrequency: path === "/legal" ? "monthly" : "weekly",
    priority: path === "/" ? 1 : 0.5,
  }));
  // 고민 타파 공개 게시판의 글(2026-11-25). 공개 사이트 목록이 생기면 거기 글도 같은 주소 규칙(/board/guide/<slug>)으로 보인다.
  // 고민우체국 글은 검색 원본이 공개 사이트(www/postoffice)라 여기 사이트맵에는 넣지 않는다(대표님 2026-11-26).
  const board: MetadataRoute.Sitemap = STARTER_GUIDES.map((g) => ({ url: `${SITE_URL}/board/guide/${g.slug}`, changeFrequency: "weekly" as const, priority: 0.4 }));
  // 쏠마을 공개 글(2026-11-30). 위기 표현이 있던 글과 보류·숨김·삭제 글은 빠진다(sitemapPosts). DB를 못 읽으면 글 주소만 빠진다.
  let community: MetadataRoute.Sitemap = [];
  try {
    community = (await sitemapPosts()).map((p) => ({ url: `${SITE_URL}/community/${p.n}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.4 }));
  } catch {
    community = [];
  }
  return [...pages, ...board, ...community];
}
