import { fail, json, requireMember, UUID } from "@/lib/community/http";
import { setPostStatus } from "@/lib/community/publish";
import { db, recordFlag, recountComments } from "@/lib/community/server";
import { isReportReason, statusAfterReport, type Status } from "@/lib/community/rules";

// 신고(로그인 회원, 자기 글·댓글은 불가, 같은 대상 1번). 불법촬영물·개인정보는 1회로 보류, 그 밖은 3회면 자동 숨김.
// 신고한 사람의 정보는 글쓴이에게 보이지 않는다(알림에도 넣지 않음).
export const runtime = "nodejs";

export async function POST(req: Request) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const b = (await req.json().catch(() => null)) as { targetKind?: unknown; targetId?: unknown; reason?: unknown; detail?: unknown } | null;
  const kind = b?.targetKind === "comment" ? "comment" : b?.targetKind === "post" ? "post" : null;
  const id = typeof b?.targetId === "string" && UUID.test(b.targetId) ? b.targetId : null;
  if (!kind || !id || !isReportReason(b?.reason)) return fail("신고 사유를 골라 주세요.", 400);
  const detail = b.reason === "other" ? (typeof b.detail === "string" ? b.detail.trim().slice(0, 300) : "") : null;
  if (b.reason === "other" && !detail) return fail("어떤 점이 문제인지 적어 주세요.", 400);
  const a = db();
  const table = kind === "post" ? "community_posts" : "community_comments";
  const { data: target } = await a.from(table).select(kind === "post" ? "id, n, status, author_id" : "id, post_id, status, author_id").eq("id", id).maybeSingle();
  if (!target) return fail("없는 글이에요.", 404);
  const t = target as unknown as { id: string; n?: number; post_id?: string; status: Status; author_id: string | null };
  if (t.author_id === m.userId) return fail("내가 쓴 것은 신고할 수 없어요.", 400);
  const { error } = await a.from("community_reports").insert({ target_kind: kind, target_id: id, reporter_id: m.userId, reason: b.reason, detail });
  if (error?.code === "23505") return json({ ok: true, already: true });
  if (error) return fail("신고를 접수하지 못했어요.", 500);
  const { count } = await a.from("community_reports").select("id", { count: "exact", head: true }).eq("target_kind", kind).eq("target_id", id);
  await a.from(table).update({ report_count: count ?? 1 }).eq("id", id);
  const next = statusAfterReport({ current: t.status, reason: b.reason, reportCount: count ?? 1 });
  const postId = kind === "post" ? id : (t.post_id as string);
  let postN = t.n ?? null;
  if (postN === null) {
    const { data: p } = await a.from("community_posts").select("n").eq("id", postId).maybeSingle();
    postN = (p?.n as number) ?? null;
  }
  if (next.status !== t.status) {
    if (kind === "post") await setPostStatus(id, next.status);
    else {
      await a.from("community_comments").update({ status: next.status }).eq("id", id);
      await recountComments(postId);
    }
  }
  const level = next.status === "held" ? "high" : next.status === "hidden" ? "high" : "low";
  const category = next.status === "held" ? "report_hold" : next.status === "hidden" ? "report_auto" : "report";
  await recordFlag({ targetKind: kind, targetId: id, postId, postN, source: "report", category: next.notify ? category : "report", level, status: next.status });
  return json({ ok: true });
}
