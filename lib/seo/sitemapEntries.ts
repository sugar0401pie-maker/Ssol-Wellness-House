import "server-only";
import { PUBLIC_PATHS, SITE_URL } from "@/lib/seo/paths";
import { episodeLastmod, latest, pageUpdated, postLastmod } from "@/lib/seo/lastmod";
import { articleFor, loadEpisodes, loadGuides } from "@/lib/board/fetchSite";
import { episodeUrl } from "@/lib/board/data";
import { db } from "@/lib/community/server";

// sitemap.xml과 IndexNow 알림이 같이 쓰는 "주소 + 마지막으로 바뀐 시각" 목록(요청문 v1.1, 2026-12-03).
// 한 곳에서 만들어서 sitemap에 보이는 lastmod와 Bing에 알리는 기준이 늘 같다.
export type Entry = { url: string; lastmod: string };

// 쏠마을: 공개 글(위기 표현 글·보류·숨김·삭제·예약 글 제외)과 그 글의 지금 보이는 댓글 시각
async function communityEntries(nowMs: number): Promise<{ posts: Entry[]; list: string | null }> {
  const nowIso = new Date(nowMs).toISOString();
  const posts: { id: string; n: number; created_at: string; updated_at: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("community_posts").select("id, n, created_at, updated_at").eq("status", "public").is("safety_flag", null).lte("created_at", nowIso).order("n").range(from, from + 999);
    if (error) throw new Error(error.message);
    posts.push(...((data ?? []) as typeof posts));
    if (!data || data.length < 1000) break;
  }
  // 댓글은 상태와 상관없이(삭제도 "바뀐 것"이라) 지금 보이는 시점이 된 것만
  const byPost = new Map<string, { created_at: string; updated_at: string | null }[]>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("community_comments").select("post_id, created_at, updated_at").lte("created_at", nowIso).order("created_at").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const c of data ?? []) {
      const arr = byPost.get(c.post_id as string) ?? [];
      arr.push({ created_at: c.created_at as string, updated_at: (c.updated_at as string | null) ?? null });
      byPost.set(c.post_id as string, arr);
    }
    if (!data || data.length < 1000) break;
  }
  const entries = posts.map((p) => ({ url: `${SITE_URL}/community/${p.n}`, lastmod: postLastmod(p, byPost.get(p.id) ?? [], nowMs) }));
  return { posts: entries, list: latest(...entries.map((e) => e.lastmod)) };
}

// 고민 가이드: 본문이 올라온 글만(요청문 6장). 본문이 없으면 "준비 중" 페이지라 sitemap·알림에서 뺀다(페이지는 열려 있음).
async function guideEntries(boardFloor: string): Promise<Entry[]> {
  const { data } = await loadGuides();
  const out: Entry[] = [];
  for (const g of data) {
    const { html } = await articleFor(g);
    if (!html || !html.replace(/<[^>]+>/g, "").trim()) continue;
    out.push({ url: `${SITE_URL}/board/guide/${g.slug}`, lastmod: latest(g.updated, boardFloor)! });
  }
  return out;
}

// 고민우체국 편지(공개된 것만) — 검색 원본은 www 쪽 주소라 앱 sitemap에는 넣지 않고 IndexNow(www 호스트)에만 쓴다.
export async function postofficeEntries(): Promise<Entry[]> {
  const { data } = await loadEpisodes(); // 공개일이 지난 편만
  return data.map((e) => ({ url: episodeUrl(e.n), lastmod: episodeLastmod(e) }));
}

// 앱 sitemap에 들어가는 주소 전부. 쏠마을 DB를 못 읽으면 쏠마을 글 주소만 빠진다(나머지는 그대로).
export async function appEntries(nowMs = Date.now()): Promise<Entry[]> {
  let community: { posts: Entry[]; list: string | null } = { posts: [], list: null };
  try {
    community = await communityEntries(nowMs);
  } catch (e) {
    console.warn("[sitemap] 쏠마을 글을 못 읽었어요:", e instanceof Error ? e.message : "unknown");
  }
  const boardFloor = pageUpdated("/board")!;
  const [guides, letters] = await Promise.all([guideEntries(boardFloor).catch(() => []), postofficeEntries().catch(() => [])]);
  const pages: Entry[] = PUBLIC_PATHS.map((path) => {
    const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
    if (path === "/board") return { url, lastmod: latest(boardFloor, ...guides.map((g) => g.lastmod), ...letters.map((l) => l.lastmod))! };
    if (path === "/community") return { url, lastmod: latest(pageUpdated("/community"), community.list)! };
    return { url, lastmod: latest(pageUpdated(path))! };
  });
  return [...pages, ...guides, ...community.posts];
}
