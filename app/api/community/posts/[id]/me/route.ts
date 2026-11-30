import { getUserIdFast } from "@/lib/supabase/auth";
import { json, UUID } from "@/lib/community/http";
import { db, signedImageUrls } from "@/lib/community/server";

// 글 화면에서 "나"에게만 필요한 것: 내가 쓴 글·댓글인지, 따봉·신고 여부, 위기 표현 안내(쓴 사람에게만), 보류 중인 내 글 본문.
// 로그인 안 했으면 빈 값. 다른 사람의 정보는 담지 않는다.
export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const empty = { loggedIn: false, isAuthor: false, likedPost: false, likedComments: [], reportedPost: false, reportedComments: [], myComments: [], crisisNotice: false, own: null };
  if (!UUID.test(id)) return json(empty);
  const userId = await getUserIdFast(req.headers.get("authorization"));
  if (!userId) return json(empty);
  const a = db();
  const [post, comments, likes, reports] = await Promise.all([
    a.from("community_posts").select("id, author_id, author_kind, status, safety_flag, head, topic, title, body, tags").eq("id", id).maybeSingle(),
    a.from("community_comments").select("id, author_id, safety_flag, status, body").eq("post_id", id),
    a.from("community_likes").select("target_kind, target_id").eq("user_id", userId),
    a.from("community_reports").select("target_kind, target_id").eq("reporter_id", userId),
  ]);
  if (!post.data) return json({ ...empty, loggedIn: true });
  const commentIds = new Set((comments.data ?? []).map((c) => c.id as string));
  const mine = (comments.data ?? []).filter((c) => c.author_id === userId);
  const isAuthor = post.data.author_id === userId && post.data.author_kind === "member";
  let own: unknown = null;
  // 보류 중인 내 글은 나에게만 내용을 보여 준다
  if (isAuthor && post.data.status === "held") {
    const { data: imgs } = await a.from("community_images").select("path, bucket").eq("post_id", id).order("ord");
    own = { title: post.data.title, body: post.data.body, tags: post.data.tags, head: post.data.head, topic: post.data.topic, images: await signedImageUrls((imgs ?? []) as { path: string; bucket: string }[]) };
  } else if (isAuthor) {
    own = { title: post.data.title, body: post.data.body, tags: post.data.tags, head: post.data.head, topic: post.data.topic, images: [] };
  }
  return json({
    loggedIn: true,
    isAuthor,
    likedPost: (likes.data ?? []).some((l) => l.target_kind === "post" && l.target_id === id),
    likedComments: (likes.data ?? []).filter((l) => l.target_kind === "comment" && commentIds.has(l.target_id as string)).map((l) => l.target_id),
    reportedPost: (reports.data ?? []).some((r) => r.target_kind === "post" && r.target_id === id),
    reportedComments: (reports.data ?? []).filter((r) => r.target_kind === "comment" && commentIds.has(r.target_id as string)).map((r) => r.target_id),
    myComments: mine.map((c) => ({ id: c.id, status: c.status, body: c.status === "held" ? c.body : undefined })),
    // 위기 표현이 있던 글·댓글을 쓴 사람에게만 도움 안내(쏘웰라 /help)
    crisisNotice: (isAuthor && post.data.safety_flag === "crisis") || mine.some((c) => c.safety_flag === "crisis"),
    postStatus: isAuthor ? post.data.status : undefined,
    own,
  });
}
