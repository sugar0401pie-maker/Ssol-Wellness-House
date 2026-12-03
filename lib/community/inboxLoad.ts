import "server-only";
import { db, sendSlack } from "./server.ts";
import { SITE_URL } from "@/lib/seo/paths";
import { findUnanswered, pingText, shouldPing, type AnswerComment, type InboxComment, type InboxPost } from "./inbox.ts";

// 답 안 한 글·댓글 읽기(최근 30일). 관리자 화면 "답 안 한 글·댓글"과 슬랙 알림이 같이 쓴다.
const DAYS = 30;
export async function loadUnanswered() {
  const a = db();
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const [posts, comments] = await Promise.all([
    a.from("community_posts").select("id, n, title, body, created_at, status, is_notice, reply_skipped_at, author_id").eq("author_kind", "member").gte("created_at", since).order("created_at", { ascending: false }).limit(500),
    a.from("community_comments").select("id, post_id, parent_id, body, created_at, status, reply_skipped_at, author_id").eq("author_kind", "member").gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
  ]);
  if (posts.error || comments.error) throw new Error(`답 안 한 글 읽기 실패: ${posts.error?.code ?? comments.error?.code}`);
  const memberPosts = (posts.data ?? []) as InboxPost[];
  const memberComments = (comments.data ?? []) as InboxComment[];
  const postIds = [...new Set([...memberPosts.map((p) => p.id), ...memberComments.map((c) => c.post_id)])];
  let answers: AnswerComment[] = [];
  if (postIds.length) {
    const { data, error } = await a.from("community_comments").select("post_id, parent_id, created_at").in("post_id", postIds).neq("author_kind", "member").limit(5000);
    if (error) throw new Error(`답 읽기 실패: ${error.code}`);
    answers = (data ?? []) as AnswerComment[];
  }
  return findUnanswered({ memberPosts, memberComments, answers, nowMs: Date.now() });
}

// 회원 글·댓글이 올라온 뒤 부른다. 1시간에 한 번까지만 슬랙으로 "답을 기다리는 글 N개 · 댓글 M개"(본문은 넣지 않음).
const PING_KEY = "inbox_ping_at";
export async function pingUnanswered(): Promise<void> {
  const a = db();
  const { data: row } = await a.from("community_settings").select("value").eq("key", PING_KEY).maybeSingle();
  const last = typeof row?.value === "string" ? row.value : null;
  if (!shouldPing(last, Date.now())) return;
  const { posts, comments } = await loadUnanswered();
  if (!posts.length && !comments.length) return;
  // 먼저 시각을 적어 두고 보낸다(동시에 여러 글이 와도 한 번만)
  await a.from("community_settings").upsert({ key: PING_KEY, value: new Date().toISOString(), updated_at: new Date().toISOString() });
  await sendSlack(pingText(posts.length, comments.length, `${SITE_URL}/admin/community#inbox`));
}
