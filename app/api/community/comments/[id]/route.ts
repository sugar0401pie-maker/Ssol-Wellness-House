import { fail, json, requireMember, UUID } from "@/lib/community/http";
import { db, isCrisisText, readSettings, recordFlag, recountComments } from "@/lib/community/server";
import { bannedWordsMessage, findBannedWords, initialStatus, parseCommentBody, screenText } from "@/lib/community/rules";

// 내 댓글 수정·삭제(쓴 사람만). 수정도 같은 걸러내기를 다시 한다.
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function own(id: string, userId: string) {
  const { data } = await db().from("community_comments").select("id, post_id, author_id, author_kind, status").eq("id", id).maybeSingle();
  return data && data.author_id === userId && data.author_kind === "member" && data.status !== "deleted" && data.status !== "hidden" ? data : null;
}

export async function PATCH(req: Request, ctx: Ctx) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail("없는 댓글이에요.", 404);
  const c = await own(id, m.userId);
  if (!c) return fail("수정할 수 없는 댓글이에요.", 403);
  const body = parseCommentBody(((await req.json().catch(() => null)) as { body?: unknown } | null)?.body);
  if (!body.ok) return fail(body.error, 400);
  const banned = findBannedWords(body.value, (await readSettings()).wordlist);
  if (banned.length) return fail(bannedWordsMessage(banned), 400);
  const hits = screenText(body.value);
  const crisis = await isCrisisText(body.value);
  const status = initialStatus(hits.map((h) => h.level));
  await db().from("community_comments").update({ body: body.value, status, safety_flag: crisis ? "crisis" : null, updated_at: new Date().toISOString() }).eq("id", id);
  await recountComments(c.post_id as string);
  const { data: post } = await db().from("community_posts").select("n").eq("id", c.post_id).maybeSingle();
  const base = { targetKind: "comment" as const, targetId: id, postId: c.post_id as string, postN: (post?.n as number) ?? null, status };
  if (crisis) await recordFlag({ ...base, source: "crisis_keyword", category: "crisis", level: "crisis" });
  for (const h of hits) await recordFlag({ ...base, source: h.category === "contact" ? "contact" : "wordlist", category: h.category, level: h.level });
  return json({ status, crisis });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail("없는 댓글이에요.", 404);
  const c = await own(id, m.userId);
  if (!c) return fail("삭제할 수 없는 댓글이에요.", 403);
  await db().from("community_comments").update({ status: "deleted", updated_at: new Date().toISOString() }).eq("id", id);
  await recountComments(c.post_id as string);
  return json({ ok: true });
}
