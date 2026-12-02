import "server-only";
import { aliasLabel, type Star } from "./characters.ts";
import { db, publicImageUrl, readSettings } from "./server.ts";
import { CROWN_SHOWN, displayLikes, isPinned, periodRange } from "./rules.ts";
import { DISPLAY_TOPICS, topicsForDisplay } from "./topics.ts";

// 화면에 나가는 쏠마을 자료(서버). 작성자 id·IP·이메일은 절대 넣지 않는다 — 캐릭터 이름만.

export type PostSummary = { n: number; head: string | null; topic: string | null; title: string; createdAt: string; hasImage: boolean; likes: number; comments: number; pinned: boolean; notice: boolean; crowned: boolean; tags: string[] };

// heads·topics는 여러 개 고를 수 있다(겹치는 것 모두, 대표님 12-01). topics는 화면 말머리 키(#연애 = 세 주제).
export type ListQuery = { heads?: string[]; topics?: string[]; tag?: string | null; range?: string | null; from?: string | null; to?: string | null; page: number; size: number };

const SUMMARY_COLS = "id, n, head, topic, title, created_at, image_count, like_count, comment_count, pinned_until, is_notice, crowned_at, tags";
type SummaryRow = { id: string; n: number; head: string | null; topic: string | null; title: string; created_at: string; image_count: number; like_count: number; comment_count: number; pinned_until: string | null; is_notice: boolean; crowned_at: string | null; tags: string[] };

// 지금 보이는 댓글 수(예약 댓글은 그 시각부터 셈)와 지금까지 더해진 운영 따봉 조절(예약 글의 조절은 기록 시각부터 보임)
type Counts = { comments: Map<string, number>; adjust: Map<string, number> } | null;
async function visibleCounts(rows: SummaryRow[], nowIso: string): Promise<Counts> {
  const ids = rows.map((r) => r.id);
  if (!ids.length) return { comments: new Map(), adjust: new Map() };
  const a = db();
  const withComments = rows.filter((r) => r.comment_count > 0).map((r) => r.id);
  const [cs, adj] = await Promise.all([
    withComments.length ? a.from("community_comments").select("post_id").in("post_id", withComments).eq("status", "public").lte("created_at", nowIso).limit(10000) : Promise.resolve({ data: [], error: null }),
    a.from("community_like_adjusts").select("target_id, delta").eq("target_kind", "post").in("target_id", ids).lte("created_at", nowIso).limit(10000),
  ]);
  if (cs.error || adj.error) return null;
  const comments = new Map<string, number>();
  for (const c of cs.data ?? []) comments.set(c.post_id as string, (comments.get(c.post_id as string) ?? 0) + 1);
  const adjust = new Map<string, number>();
  for (const x of adj.data ?? []) adjust.set(x.target_id as string, (adjust.get(x.target_id as string) ?? 0) + (x.delta as number));
  return { comments, adjust };
}

const toSummary = (r: SummaryRow, captureMode: boolean, now: Date, counts: Counts): PostSummary => ({
  n: r.n,
  head: r.head,
  topic: r.topic,
  title: r.title,
  createdAt: r.created_at,
  hasImage: r.image_count > 0,
  likes: displayLikes({ real: r.like_count, adjust: counts?.adjust.get(r.id) ?? 0, captureMode }),
  comments: counts ? counts.comments.get(r.id) ?? 0 : r.comment_count,
  pinned: r.is_notice || isPinned(r.pinned_until, now),
  notice: r.is_notice,
  crowned: !!r.crowned_at && new Date(r.crowned_at) <= now,
  tags: r.tags ?? [],
});

// 목록: 첫 쪽 맨 위에 공지(늘 고정) → 고정 글 → #오늘의쏠톡(가장 최근에 등극한 3개, 분류·기간을 고르지 않았을 때) → 나머지(게시 시각 최신순).
export async function listPosts(q: ListQuery): Promise<{ pinned: PostSummary[]; crowned: PostSummary[]; items: PostSummary[]; total: number }> {
  const now = new Date();
  const { captureMode } = await readSettings();
  const nowIso = now.toISOString();
  const visible = () => db().from("community_posts").select(SUMMARY_COLS).eq("status", "public").lte("created_at", nowIso);
  // 예약 게시(대표님 12-01): 게시 시각(created_at)이 아직 오지 않은 글은 그때까지 안 보인다(운영진이 시각을 정해 넣은 글).
  let query = db().from("community_posts").select(SUMMARY_COLS, { count: "exact" }).eq("status", "public").eq("is_notice", false).lte("created_at", nowIso).or(`pinned_until.is.null,pinned_until.lte.${nowIso}`);
  if (q.heads?.length) query = query.in("head", q.heads);
  if (q.topics?.length) query = query.in("topic", topicsForDisplay(q.topics));
  if (q.tag) query = query.contains("tags", [q.tag]);
  const per = periodRange({ range: q.range, from: q.from, to: q.to }, now);
  if (per.from) query = query.gte("created_at", per.from);
  if (per.to) query = query.lt("created_at", per.to);
  const filtered = !!(q.heads?.length || q.topics?.length || q.tag || per.from || per.to);
  const start = (q.page - 1) * q.size;
  const first = q.page === 1;
  const [{ data, count, error }, noticeRes, pinnedRes, crownRes] = await Promise.all([
    query.order("created_at", { ascending: false }).order("n", { ascending: false }).range(start, start + q.size - 1),
    first ? visible().eq("is_notice", true).order("n").limit(10) : Promise.resolve({ data: [] as SummaryRow[] }),
    first ? visible().eq("is_notice", false).gt("pinned_until", nowIso).order("created_at", { ascending: false }).limit(5) : Promise.resolve({ data: [] as SummaryRow[] }),
    first && !filtered ? visible().eq("is_notice", false).not("crowned_at", "is", null).lte("crowned_at", nowIso).order("crowned_at", { ascending: false }).limit(CROWN_SHOWN) : Promise.resolve({ data: [] as SummaryRow[] }),
  ]);
  if (error) console.error("[community] 목록 읽기 실패:", error.code);
  const pinnedRows = [...((noticeRes.data ?? []) as SummaryRow[]), ...((pinnedRes.data ?? []) as SummaryRow[])];
  const crownRows = (crownRes.data ?? []) as SummaryRow[];
  const rows = (data ?? []) as SummaryRow[];
  const counts = await visibleCounts([...pinnedRows, ...crownRows, ...rows], nowIso);
  return {
    pinned: pinnedRows.map((r) => toSummary(r, captureMode, now, counts)),
    crowned: crownRows.map((r) => toSummary(r, captureMode, now, counts)),
    items: rows.map((r) => toSummary(r, captureMode, now, counts)),
    total: count ?? 0,
  };
}

// 회원 전용 검색: 제목 / 고민 주제(이름·태그) / 제목+내용
export async function searchPosts(p: { scope: "title" | "topic" | "all"; q: string; page: number; size: number }): Promise<{ items: PostSummary[]; total: number }> {
  const now = new Date();
  const { captureMode } = await readSettings();
  const q = p.q.replace(/[%,()]/g, " ").trim().slice(0, 40);
  if (!q) return { items: [], total: 0 };
  let query = db().from("community_posts").select(SUMMARY_COLS, { count: "exact" }).eq("status", "public").lte("created_at", new Date().toISOString());
  if (p.scope === "title") query = query.ilike("title", `%${q}%`);
  else if (p.scope === "all") query = query.or(`title.ilike.%${q}%,body.ilike.%${q}%`);
  else {
    const keys = topicsForDisplay(DISPLAY_TOPICS.filter((t) => t.label.includes(q.replace(/^#/, ""))).map((t) => t.key));
    const tag = q.replace(/^#/, "");
    query = keys.length ? query.or(`topic.in.(${keys.join(",")}),tags.cs.{${tag}}`) : query.contains("tags", [tag]);
  }
  const start = (p.page - 1) * p.size;
  const { data, count, error } = await query.order("created_at", { ascending: false }).order("n", { ascending: false }).range(start, start + p.size - 1);
  if (error) console.error("[community] 검색 실패:", error.code);
  const rows = (data ?? []) as SummaryRow[];
  const counts = await visibleCounts(rows, now.toISOString());
  return { items: rows.map((r) => toSummary(r, captureMode, now, counts)), total: count ?? 0 };
}

export type CommentView = { id: string; parentId: string | null; label: string; isPostAuthor: boolean; body: string; createdAt: string; likes: number; edited: boolean };
export type PostDetail = {
  id: string;
  n: number;
  head: string | null;
  topic: string | null;
  notice: boolean;
  crowned: boolean;
  title: string;
  body: string;
  tags: string[];
  createdAt: string;
  edited: boolean;
  status: "public" | "held" | "hidden" | "deleted";
  crisis: boolean;
  authorLabel: string;
  likes: number;
  images: { url: string }[];
  comments: CommentView[];
  prev: { n: number; title: string } | null;
  next: { n: number; title: string } | null;
};

type AliasRow = { id: string; character_key: string; dup_no: number; star: Star; is_author: boolean };

// 공개 글 상세. 보류·숨김 글은 본문 없이 상태만, 삭제 글은 null(없는 주소).
export async function getPost(n: number): Promise<PostDetail | null> {
  const a = db();
  const { captureMode } = await readSettings();
  const { data: p } = await a.from("community_posts").select("id, n, head, topic, title, body, tags, created_at, updated_at, status, safety_flag, like_count, is_notice, crowned_at").eq("n", n).maybeSingle();
  if (!p || p.status === "deleted") return null;
  if (new Date(p.created_at).getTime() > Date.now()) return null; // 예약 게시: 시각 전에는 없는 주소
  const status = p.status as PostDetail["status"];
  const now = new Date();
  const base = { id: p.id as string, n: p.n as number, head: (p.head as string | null) ?? null, topic: (p.topic as string | null) ?? null, notice: !!p.is_notice, crowned: !!p.crowned_at && new Date(p.crowned_at) <= now, createdAt: p.created_at as string, edited: new Date(p.updated_at).getTime() - new Date(p.created_at).getTime() > 60_000, status, crisis: p.safety_flag === "crisis" };
  if (status !== "public") {
    return { ...base, title: "", body: "", tags: [], authorLabel: "", likes: 0, images: [], comments: [], prev: null, next: null };
  }
  const nowIso = now.toISOString();
  // 이전·다음 글은 게시 시각 순(예약 게시 글은 번호와 게시 순서가 다를 수 있음). 공지는 앞뒤 글에 넣지 않는다.
  const [aliases, comments, images, prev, next, adj] = await Promise.all([
    a.from("community_aliases").select("id, character_key, dup_no, star, is_author").eq("post_id", p.id),
    a.from("community_comments").select("id, parent_id, alias_id, body, created_at, updated_at, like_count, like_adjust").eq("post_id", p.id).eq("status", "public").lte("created_at", nowIso).order("created_at"),
    a.from("community_images").select("path, bucket, ord").eq("post_id", p.id).order("ord"),
    a.from("community_posts").select("n, title").eq("status", "public").eq("is_notice", false).lte("created_at", nowIso).lt("created_at", p.created_at).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    a.from("community_posts").select("n, title").eq("status", "public").eq("is_notice", false).lte("created_at", nowIso).gt("created_at", p.created_at).order("created_at").limit(1).maybeSingle(),
    a.from("community_like_adjusts").select("delta").eq("target_kind", "post").eq("target_id", p.id).lte("created_at", nowIso),
  ]);
  const adjust = (adj.data ?? []).reduce((s2, x) => s2 + (x.delta as number), 0);
  // 답글은 바로 위 댓글이 보일 때만(예약된 상위 댓글보다 먼저 보이지 않게)
  const shown = new Set((comments.data ?? []).map((c) => c.id as string));
  const byId = new Map(((aliases.data ?? []) as AliasRow[]).map((r) => [r.id, r]));
  const author = ((aliases.data ?? []) as AliasRow[]).find((r) => r.is_author);
  const label = (r: AliasRow | undefined) => (r ? aliasLabel({ characterKey: r.character_key, dupNo: r.dup_no, star: r.star }) : "익명");
  return {
    ...base,
    title: p.title as string,
    body: p.body as string,
    tags: (p.tags as string[]) ?? [],
    authorLabel: p.is_notice ? "쏠마을 운영진" : label(author), // 공지는 캐릭터 없이 운영진 이름(대표님 12-02 첫 게시글 양식)
    likes: displayLikes({ real: p.like_count as number, adjust, captureMode }),
    images: (images.data ?? []).filter((i) => i.bucket === "public").map((i) => ({ url: publicImageUrl(i.path as string) })),
    comments: (comments.data ?? []).filter((c) => !c.parent_id || shown.has(c.parent_id as string)).map((c) => {
      const al = byId.get(c.alias_id as string);
      return { id: c.id as string, parentId: (c.parent_id as string | null) ?? null, label: label(al), isPostAuthor: !!al?.is_author, body: c.body as string, createdAt: c.created_at as string, likes: displayLikes({ real: c.like_count as number, adjust: c.like_adjust as number, captureMode }), edited: new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 60_000 };
    }),
    prev: prev.data ? { n: prev.data.n as number, title: prev.data.title as string } : null,
    next: next.data ? { n: next.data.n as number, title: next.data.title as string } : null,
  };
}

// 사이트맵: 공개 글 중 위기 표시가 없는 것만(위기 글은 검색 제외, 대표님 11-30)
export async function sitemapPosts(): Promise<{ n: number; updatedAt: string }[]> {
  const { data, error } = await db().from("community_posts").select("n, updated_at").eq("status", "public").is("safety_flag", null).lte("created_at", new Date().toISOString()).order("n", { ascending: false }).limit(5000);
  if (error) return [];
  return (data ?? []).map((r) => ({ n: r.n as number, updatedAt: r.updated_at as string }));
}
