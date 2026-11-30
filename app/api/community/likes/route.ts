import { fail, json, requireMember, UUID } from "@/lib/community/http";
import { db, readSettings, recountLikes } from "@/lib/community/server";
import { displayLikes } from "@/lib/community/rules";

// 따봉 누르기/취소(로그인 회원, 자기 글·댓글도 가능, 1인 1회).
export const runtime = "nodejs";

export async function POST(req: Request) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const b = (await req.json().catch(() => null)) as { targetKind?: unknown; targetId?: unknown } | null;
  const kind = b?.targetKind === "comment" ? "comment" : b?.targetKind === "post" ? "post" : null;
  const id = typeof b?.targetId === "string" && UUID.test(b.targetId) ? b.targetId : null;
  if (!kind || !id) return fail("잘못된 요청이에요.", 400);
  const a = db();
  const { data: target } = await a.from(kind === "post" ? "community_posts" : "community_comments").select("id, status, like_adjust").eq("id", id).maybeSingle();
  if (!target || target.status !== "public") return fail("따봉을 누를 수 없어요.", 404);
  const { data: existing } = await a.from("community_likes").select("user_id").eq("target_kind", kind).eq("target_id", id).eq("user_id", m.userId).maybeSingle();
  if (existing) await a.from("community_likes").delete().eq("target_kind", kind).eq("target_id", id).eq("user_id", m.userId);
  else {
    const { error } = await a.from("community_likes").insert({ target_kind: kind, target_id: id, user_id: m.userId });
    if (error && error.code !== "23505") return fail("따봉을 누르지 못했어요.", 500);
  }
  const real = await recountLikes(kind, id);
  const { captureMode } = await readSettings();
  return json({ liked: !existing, likes: displayLikes({ real, adjust: target.like_adjust as number, captureMode }) });
}
