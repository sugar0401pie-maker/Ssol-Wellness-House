import "server-only";
import { aliasLabel, type Star } from "./characters.ts";
import { db, publicImageUrl, readSettings } from "./server.ts";
import { displayLikes, isPinned, periodRange } from "./rules.ts";
import { DISPLAY_TOPICS, topicsForDisplay } from "./topics.ts";

// 화면에 나가는 쏠마을 자료(서버). 작성자 id·IP·이메일은 절대 넣지 않는다 — 캐릭터 이름만.

export type PostSummary = { n: number; head: string; topic: string; title: string; createdAt: string; hasImage: boolean; likes: number; comments: number; pinned: boolean; tags: string[] };

// heads·topics는 여러 개 고를 수 있다(겹치는 것 모두, 대표님 12-01). topics는 화면 말머리 키(#연애 = 세 주제).
export type ListQuery = { heads?: string[]; topics?: string[]; tag?: string | null; range?: string | null; from?: string | null; to?: string | null; page: number; size: number };

const SUMMARY_COLS = "id, n, head, topic, title, created_at, image_count, like_count, like_adjust, comment_count, pinned_until, tags";
type SummaryRow = { id: string; n: number; head: string; topic: string; title: string; created_at: string; image_count: number; like_count: number; like_adjust: number; comment_count: number; pinned_until: string | null; tags: string[] };

// 댓글 수는 지금 보이는 댓글만(예약 댓글은 그 시각부터 셈)
async function visibleCommentCounts(rows: SummaryRow[], nowIso: string): Promise<Map<number, number> | null> {
  const ids = rows.filter((r) => r.comment_count > 0).map((r) => r.id);
  if (!ids.length) return new Map();
  const { data, error } = await db().from("community_comments").select("post_id").in("post_id", ids).eq("status", "public").lte("created_at", nowIso).limit(5000);
  if (error) return null;
  const byId = new Map<string, number>();
  for (const c of data ?? []) byId.set(c.post_id as string, (byId.get(c.post_id as string) ?? 0) + 1);
  const out = new Map<number, number>();
  for (const r of rows) out.set(r.n, byId.get(r.id) ?? 0);
  return out;
}

const toSummary = (r: SummaryRow, captureMode: boolean, now: Date, counts?: Map<number, number> | null): PostSummary => ({
  n: r.n,
  head: r.head,
  topic: r.topic,
  title: r.title,
  createdAt: r.created_at,
  hasImage: r.image_count > 0,
  likes: displayLikes({ real: r.like_count, adjust: r.like_adjust, captureMode }),
  comments: counts?.get(r.n) ?? r.comment_count,
  pinned: isPinned(r.pinned_until, now),
  tags: r.tags ?? [],
});

export async function listPosts(q: ListQuery): Promise<{ pinned: PostSummary[]; items: PostSummary[]; total: number }> {
  const now = new Date();
  const { captureMode } = await readSettings();
  const nowIso = now.toISOString();
  // 예약 게시(대표님 12-01): 게시 시각(created_at)이 아직 오지 않은 글은 그때까지 안 보인다(운영진이 시각을 정해 넣은 글).
  let query = db().from("community_posts").select(SUMMARY_COLS, { count: "exact" }).eq("status", "public").lte("created_at", nowIso).or(`pinned_until.is.null,pinned_until.lte.${nowIso}`);
  if (q.heads?.length) query = query.in("head", q.heads);
  if (q.topics?.length) query = query.in("topic", topicsForDisplay(q.topics));
  if (q.tag) query = query.contains("tags", [q.tag]);
  const per = periodRange({ range: q.range, from: q.from, to: q.to }, now);
  if (per.from) query = query.gte("created_at", per.from);
  if (per.to) query = query.lt("created_at", per.to);
  const start = (q.page - 1) * q.size;
  const [{ data, count, error }, pinnedRes] = await Promise.all([
    query.order("n", { ascending: false }).range(start, start + q.size - 1),
    q.page === 1 ? db().from("community_posts").select(SUMMARY_COLS).eq("status", "public").lte("created_at", nowIso).gt("pinned_until", nowIso).order("n", { ascending: false }).limit(5) : Promise.resolve({ data: [] as SummaryRow[] }),
  ]);
  if (error) console.error("[community] 목록 읽기 실패:", error.code);
  const pinnedRows = (pinnedRes.data ?? []) as SummaryRow[];
  const rows = (data ?? []) as SummaryRow[];
  const counts = await visibleCommentCounts([...pinnedRows, ...rows], nowIso);
  return {
    pinned: pinnedRows.map((r) => toSummary(r, captureMode, now, counts)),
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
  const { data, count, error } = await query.order("n", { ascending: false }).range(start, start + p.size - 1);
  if (error) console.error("[community] 검색 실패:", error.code);
  return { items: ((data ?? []) as SummaryRow[]).map((r) => toSummary(r, captureMode, now)), total: count ?? 0 };
}

export type CommentView = { id: string; label: string; isPostAuthor: boolean; body: string; createdAt: string; likes: number; edited: boolean };
export type PostDetail = {
  id: string;
  n: number;
  head: string;
  topic: string;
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
  const { data: p } = await a.from("community_posts").select("id, n, head, topic, title, body, tags, created_at, updated_at, status, safety_flag, like_count, like_adjust").eq("n", n).maybeSingle();
  if (!p || p.status === "deleted") return null;
  if (new Date(p.created_at).getTime() > Date.now()) return null; // 예약 게시: 시각 전에는 없는 주소
  const status = p.status as PostDetail["status"];
  const base = { id: p.id as string, n: p.n as number, head: p.head as string, topic: p.topic as string, createdAt: p.created_at as string, edited: new Date(p.updated_at).getTime() - new Date(p.created_at).getTime() > 60_000, status, crisis: p.safety_flag === "crisis" };
  if (status !== "public") {
    return { ...base, title: "", body: "", tags: [], authorLabel: "", likes: 0, images: [], comments: [], prev: null, next: null };
  }
  const [aliases, comments, images, prev, next] = await Promise.all([
    a.from("community_aliases").select("id, character_key, dup_no, star, is_author").eq("post_id", p.id),
    a.from("community_comments").select("id, alias_id, body, created_at, updated_at, like_count, like_adjust").eq("post_id", p.id).eq("status", "public").lte("created_at", new Date().toISOString()).order("created_at"),
    a.from("community_images").select("path, bucket, ord").eq("post_id", p.id).order("ord"),
    a.from("community_posts").select("n, title").eq("status", "public").lte("created_at", new Date().toISOString()).lt("n", p.n).order("n", { ascending: false }).limit(1).maybeSingle(),
    a.from("community_posts").select("n, title").eq("status", "public").lte("created_at", new Date().toISOString()).gt("n", p.n).order("n").limit(1).maybeSingle(),
  ]);
  const byId = new Map(((aliases.data ?? []) as AliasRow[]).map((r) => [r.id, r]));
  const author = ((aliases.data ?? []) as AliasRow[]).find((r) => r.is_author);
  const label = (r: AliasRow | undefined) => (r ? aliasLabel({ characterKey: r.character_key, dupNo: r.dup_no, star: r.star }) : "익명");
  return {
    ...base,
    title: p.title as string,
    body: p.body as string,
    tags: (p.tags as string[]) ?? [],
    authorLabel: label(author),
    likes: displayLikes({ real: p.like_count as number, adjust: p.like_adjust as number, captureMode }),
    images: (images.data ?? []).filter((i) => i.bucket === "public").map((i) => ({ url: publicImageUrl(i.path as string) })),
    comments: (comments.data ?? []).map((c) => {
      const al = byId.get(c.alias_id as string);
      return { id: c.id as string, label: label(al), isPostAuthor: !!al?.is_author, body: c.body as string, createdAt: c.created_at as string, likes: displayLikes({ real: c.like_count as number, adjust: c.like_adjust as number, captureMode }), edited: new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 60_000 };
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
