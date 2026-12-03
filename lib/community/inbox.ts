// "답 안 한 글·댓글"(대표님 2026-12-02): 회원이 쓴 글·댓글 중 운영진·쏘웰라 AI가 아직 답하지 않은 것.
// - 글: 그 글에 운영진·AI 댓글이 하나도 없으면(예약된 AI 댓글도 답한 것으로 친다).
// - 댓글: 그 댓글 줄(맨 위 댓글 아래)에 그 댓글보다 뒤에 단 운영진·AI 답글이 없으면.
// - 공개가 아닌 것, 아직 게시 시각 전인 것, "답 안 해도 됨"으로 넘긴 것은 뺀다.
// 순수 함수 — DB는 부르는 쪽(inboxLoad.ts)이 읽는다.
export type InboxPost = { id: string; n: number; title: string; body: string; created_at: string; status: string; is_notice: boolean; reply_skipped_at: string | null; author_id?: string | null };
export type InboxComment = { id: string; post_id: string; parent_id: string | null; body: string; created_at: string; status: string; reply_skipped_at: string | null; author_id?: string | null };
export type AnswerComment = { post_id: string; parent_id: string | null; created_at: string };

export function findUnanswered(p: { memberPosts: InboxPost[]; memberComments: InboxComment[]; answers: AnswerComment[]; nowMs: number }): { posts: InboxPost[]; comments: InboxComment[] } {
  const t = (s: string) => new Date(s).getTime();
  const open = (x: { status: string; created_at: string; reply_skipped_at: string | null }) => x.status === "public" && t(x.created_at) <= p.nowMs && !x.reply_skipped_at;
  const answeredPosts = new Set(p.answers.map((a) => a.post_id));
  const posts = p.memberPosts.filter((x) => open(x) && !x.is_notice && !answeredPosts.has(x.id));
  const comments = p.memberComments.filter((c) => {
    if (!open(c)) return false;
    const top = c.parent_id ?? c.id;
    return !p.answers.some((a) => a.parent_id === top && t(a.created_at) >= t(c.created_at));
  });
  const newest = <T extends { created_at: string }>(xs: T[]) => [...xs].sort((a, b) => t(b.created_at) - t(a.created_at));
  return { posts: newest(posts), comments: newest(comments) };
}

// 슬랙 알림은 1시간에 한 번까지(대표님 12-02: 글·댓글마다 보내면 너무 많음).
export const INBOX_PING_GAP_MS = 60 * 60 * 1000;
export const shouldPing = (lastPingIso: string | null, nowMs: number): boolean => !lastPingIso || nowMs - new Date(lastPingIso).getTime() >= INBOX_PING_GAP_MS;
export const pingText = (posts: number, comments: number, link: string): string => `[쏠마을] 답을 기다리는 글 ${posts}개 · 댓글 ${comments}개가 있어요.\n${link}`;
