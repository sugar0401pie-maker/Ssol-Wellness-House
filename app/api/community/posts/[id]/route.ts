import { withUsageScope } from "@/lib/ai/usage";
import { fail, json, requireMember, UUID } from "@/lib/community/http";
import { setPostStatus, updatePost } from "@/lib/community/publish";
import { db } from "@/lib/community/server";
import { parsePostInput } from "@/lib/community/rules";

// 내 글 수정·삭제(글쓴이만). 삭제는 지우지 않고 status=deleted(사진은 비공개 보관함으로).
export const runtime = "nodejs";
export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

// 수정 화면용: 글 번호(n)로 내 글을 불러온다(글쓴이만). 사진은 수정할 수 없다(그대로 둠).
export async function GET(req: Request, ctx: Ctx) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const { id } = await ctx.params;
  if (!/^\d{1,12}$/.test(id)) return fail("없는 글이에요.", 404);
  const { data: p } = await db().from("community_posts").select("id, n, head, topic, title, body, tags, author_id, author_kind, status, image_count").eq("n", Number(id)).maybeSingle();
  if (!p || p.author_id !== m.userId || p.author_kind !== "member" || p.status === "deleted" || p.status === "hidden") return fail("수정할 수 없는 글이에요.", 403);
  return json({ id: p.id, n: p.n, head: p.head, topic: p.topic, title: p.title, body: p.body, tags: p.tags, imageCount: p.image_count });
}

export async function PATCH(req: Request, ctx: Ctx) {
  return withUsageScope("community_post_edit", async () => {
    const m = await requireMember(req);
    if (!m.ok) return m.res;
    const { id } = await ctx.params;
    if (!UUID.test(id)) return fail("없는 글이에요.", 404);
    const parsed = parsePostInput(await req.json().catch(() => null), { staff: false });
    if (!parsed.ok) return fail(parsed.error, 400);
    const r = await updatePost({ postId: id, authorId: m.userId, input: parsed.value });
    if (!r.ok) return fail(r.error ?? "수정하지 못했어요.", 403);
    return json({ status: r.status, crisis: r.crisis });
  });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail("없는 글이에요.", 404);
  const { data: post } = await db().from("community_posts").select("author_id, author_kind, status").eq("id", id).maybeSingle();
  if (!post || post.author_id !== m.userId || post.author_kind !== "member" || post.status === "deleted") return fail("삭제할 수 없는 글이에요.", 403);
  await setPostStatus(id, "deleted");
  return json({ ok: true });
}
