import { after } from "next/server";
import { withUsageScope } from "@/lib/ai/usage";
import { fail, json, requireMember } from "@/lib/community/http";
import { listPosts } from "@/lib/community/read";
import { createPost, draftAfter } from "@/lib/community/publish";
import { notifyDraftBacklog, pingUnanswered } from "@/lib/community/inboxLoad";
import { banOf, clientIp, recentCount } from "@/lib/community/server";
import { isBanned, pageNo, pageSize, parsePostInput, POST_RATE } from "@/lib/community/rules";
import { isDisplayTopicKey, isHeadKey, splitKeys } from "@/lib/community/topics";

// 쏠마을 글 목록(누구나) · 글 올리기(로그인 회원).
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const data = await listPosts({
    heads: splitKeys(u.searchParams.get("head"), isHeadKey),
    topics: splitKeys(u.searchParams.get("topic"), isDisplayTopicKey),
    tag: u.searchParams.get("tag")?.slice(0, 20) || null,
    range: u.searchParams.get("range"),
    from: u.searchParams.get("from"),
    to: u.searchParams.get("to"),
    page: pageNo(u.searchParams.get("page")),
    size: pageSize(u.searchParams.get("size")),
  });
  return json(data);
}

export async function POST(req: Request) {
  return withUsageScope("community_post", () => handlePOST(req));
}

async function handlePOST(req: Request) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  if (isBanned(await banOf(m.userId), new Date())) return fail("운영정책 위반으로 지금은 글과 댓글을 쓸 수 없어요. 궁금한 점은 고객센터로 문의해 주세요.", 403, "banned");
  if ((await recentCount("community_posts", m.userId, POST_RATE.windowMs)) >= POST_RATE.max) return fail("조금 뒤에 다시 올려 주세요.", 429, "rate_limited");
  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = parsePostInput(raw, { staff: false });
  if (!parsed.ok) return fail(parsed.error, 400);
  const imagePaths = Array.isArray(raw?.images) ? (raw!.images as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const r = await createPost({ authorId: m.userId, staff: false, input: parsed.value, imagePaths, ip: clientIp(req) });
  if (!r.ok) return fail(r.error, r.status ?? 500);
  // AI 댓글 초안은 응답을 보낸 뒤에(운영진 검토함으로 감)
  after(async () => {
    await draftAfter(r.id, r.categories).catch((e) => console.error("[community] AI 댓글 초안 실패:", e instanceof Error ? e.message : "unknown"));
    await pingUnanswered().catch((e) => console.error("[community] 답 안 한 글 알림 실패:", e instanceof Error ? e.message : "unknown")); // 1시간에 한 번까지(대표님 12-02)
    await notifyDraftBacklog().catch(() => {}); // 초안 대기 10개 넘으면 메일(대표님 12-04)
  });
  return json({ n: r.n, status: r.status, crisis: r.crisis });
}
