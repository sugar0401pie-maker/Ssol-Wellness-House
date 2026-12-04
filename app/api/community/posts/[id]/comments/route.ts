import { after } from "next/server";
import { withUsageScope } from "@/lib/ai/usage";
import { fail, json, requireMember, UUID } from "@/lib/community/http";
import { createComment, moderateCommentAfter } from "@/lib/community/publish";
import { draftCommentReply } from "@/lib/community/ai";
import { notifyDraftBacklog, pingUnanswered } from "@/lib/community/inboxLoad";
import { banOf, clientIp, recentCount } from "@/lib/community/server";
import { COMMENT_RATE, isBanned, parseCommentBody } from "@/lib/community/rules";

// 댓글 달기(로그인 회원, 사진 없음). AI 검사는 응답 뒤에 — 높음이면 보류로 바뀐다.
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return withUsageScope("community_comment", async () => {
    const m = await requireMember(req);
    if (!m.ok) return m.res;
    const { id } = await ctx.params;
    if (!UUID.test(id)) return fail("없는 글이에요.", 404);
    if (isBanned(await banOf(m.userId), new Date())) return fail("운영정책 위반으로 지금은 글과 댓글을 쓸 수 없어요. 궁금한 점은 고객센터로 문의해 주세요.", 403, "banned");
    if ((await recentCount("community_comments", m.userId, COMMENT_RATE.windowMs)) >= COMMENT_RATE.max) return fail("조금 뒤에 다시 올려 주세요.", 429, "rate_limited");
    const raw = (await req.json().catch(() => null)) as { body?: unknown; parentId?: unknown } | null;
    const body = parseCommentBody(raw?.body);
    if (!body.ok) return fail(body.error, 400);
    const parentId = typeof raw?.parentId === "string" && UUID.test(raw.parentId) ? raw.parentId : null;
    const r = await createComment({ postId: id, authorId: m.userId, staff: false, body: body.value, ip: clientIp(req), parentId });
    if (!r.ok) return fail(r.error, r.status ?? 500);
    // 응답 뒤에: 댓글 검사 → (문제없으면) 쏘웰라 AI 답글 초안 → 답 안 한 글·댓글 슬랙 알림(1시간에 한 번까지). 대표님 12-02
    after(async () => {
      try {
        if (r.status === "public") {
          const cats = await moderateCommentAfter(r.id, id, r.postN, body.value);
          if (cats) await draftCommentReply(r.id, cats);
        }
        await pingUnanswered();
        await notifyDraftBacklog().catch(() => {}); // 초안 대기 10개 넘으면 메일(대표님 12-04)
      } catch (e) {
        console.error("[community] 댓글 뒤 작업 실패:", e instanceof Error ? e.message : "unknown");
      }
    });
    return json({ id: r.id, status: r.status, crisis: r.crisis });
  });
}
