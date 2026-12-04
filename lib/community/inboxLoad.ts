import "server-only";
import { ALERT_EMAIL, db, sendSlack } from "./server.ts";
import { sendEmail } from "@/lib/email/resend";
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

// AI 댓글 초안이 검토를 기다리는 게 10개를 넘으면 메일로 알린다(대표님 2026-12-04). 하루에 한 번까지 — 개수와 관리자 링크만(본문 없음).
export const DRAFT_BACKLOG_LIMIT = 10;
const DRAFT_MAIL_KEY = "draft_backlog_mail_at";
const DRAFT_MAIL_GAP_MS = 24 * 3600_000;
export async function notifyDraftBacklog(): Promise<void> {
  const a = db();
  const { count, error } = await a.from("community_ai_comments").select("id", { count: "exact", head: true }).eq("status", "pending");
  if (error || (count ?? 0) <= DRAFT_BACKLOG_LIMIT) return;
  const { data: row } = await a.from("community_settings").select("value").eq("key", DRAFT_MAIL_KEY).maybeSingle();
  const last = typeof row?.value === "string" ? Date.parse(row.value) : NaN;
  if (Number.isFinite(last) && Date.now() - last < DRAFT_MAIL_GAP_MS) return;
  await a.from("community_settings").upsert({ key: DRAFT_MAIL_KEY, value: new Date().toISOString(), updated_at: new Date().toISOString() });
  const link = `${SITE_URL}/admin/community#inbox`;
  const r = await sendEmail({ to: ALERT_EMAIL(), subject: `[쏠마을] AI 댓글 초안 ${count}개가 검토를 기다려요`, text: `쏘웰라 AI 댓글 초안 ${count}개가 승인을 기다리고 있어요(10개 넘음).\n관리자 화면에서 확인해 주세요: ${link}` });
  if (!r.ok) console.warn("[community] 초안 대기 알림 메일 실패");
}
