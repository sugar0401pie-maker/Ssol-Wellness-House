import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { withUsageScope } from "@/lib/ai/usage";
import { adminSecretForCodes, auditOrBlock, clientIp, requireAdmin } from "@/lib/admin/server";
import { pseudonymCode } from "@/lib/admin/privacy";
import { publishAiComment } from "@/lib/community/ai";
import { createComment, createPost, setPostStatus } from "@/lib/community/publish";
import { db, forgetSettings, maybeCrown, readSettings, recountComments } from "@/lib/community/server";
import { BODY_MAX, endOfKstDay, normalizeTags, parseCommentBody, parsePostInput, TITLE_MAX, type Status } from "@/lib/community/rules";
import { isDisplayTopicKey, isHeadKey, isTopicKey } from "@/lib/community/topics";
import { characterByKey } from "@/lib/community/characters";
import { TONE_GUIDE_DEFAULT } from "@/lib/community/toneGuide";
import { UUID } from "@/lib/community/http";
import { loadUnanswered } from "@/lib/community/inboxLoad";
import { memberStats, type MemberRow } from "@/lib/community/memberStats";

// 쏠마을 관리(관리자 화면 "쏠마을" 칸). 관리자 계정 + 관리자 암호가 있어야 한다(requireAdmin).
// 작성 회원은 되돌릴 수 없는 코드(U-…)와 IP로만 보여 준다. 실제 작성자를 확인하거나 무언가를 바꾸면 열람 기록을 먼저 남긴다.
export const runtime = "nodejs";
export const maxDuration = 60;

const no = { headers: { "Cache-Control": "no-store" } };

// 회원이 쓴 글·댓글의 작성자·시각만 전부(서버가 한 번에 1,000행까지 주므로 나눠 읽는다).
async function memberRows(table: "community_posts" | "community_comments"): Promise<MemberRow[]> {
  const out: MemberRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from(table).select("author_id, created_at").eq("author_kind", "member").order("created_at").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as MemberRow[]));
    if (!data || data.length < 1000) return out;
  }
}
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.res;
  const a = db();
  const secret = adminSecretForCodes();
  const u = new URL(req.url);
  const status = u.searchParams.get("status");
  // 글 하나 수정 화면용(대표님 12-02: 관리자는 어떤 글이든 수정). ?edit=<글 번호>
  const editN = Number(u.searchParams.get("edit"));
  if (Number.isInteger(editN) && editN > 0) {
    const { data: p } = await a.from("community_posts").select("id, n, head, topic, title, body, tags, status, is_notice, created_at").eq("n", editN).maybeSingle();
    return p ? NextResponse.json({ post: p }, no) : bad("없는 글 번호예요.", 404);
  }
  // 글 목록 필터·쪽(대표님 2026-12-04): 기간(한국 날짜)·구분(공지·오늘의쏠톡)·말머리·소주제·작성자(회원/운영진) + 10개씩 쪽
  const POST_PAGE = 10;
  const sp = u.searchParams;
  const page = Math.max(1, Math.min(1000, Number(sp.get("page")) || 1));
  const dayKey = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const from = dayKey(sp.get("from"));
  const to = dayKey(sp.get("to"));
  let postsQ = a.from("community_posts").select("id, n, head, topic, title, status, safety_flag, author_id, author_kind, author_ip, report_count, like_count, like_adjust, comment_count, image_count, pinned_until, crowned_at, crown_locked, is_notice, created_at", { count: "exact" }).order("n", { ascending: false });
  if (status === "public" || status === "held" || status === "hidden" || status === "deleted") postsQ = postsQ.eq("status", status);
  if (from) postsQ = postsQ.gte("created_at", `${from}T00:00:00+09:00`);
  if (to) postsQ = postsQ.lt("created_at", new Date(Date.parse(`${to}T00:00:00+09:00`) + 86_400_000).toISOString());
  const kind = sp.get("kind");
  if (kind === "crowned") postsQ = postsQ.not("crowned_at", "is", null).lte("crowned_at", new Date().toISOString());
  else if (kind === "notice") postsQ = postsQ.eq("is_notice", true);
  else if (kind === "plain") postsQ = postsQ.eq("is_notice", false).is("crowned_at", null);
  const topicF = sp.get("topic");
  if (topicF && isTopicKey(topicF)) postsQ = postsQ.eq("topic", topicF);
  else if (topicF === "none") postsQ = postsQ.is("topic", null);
  const headF = sp.get("head");
  if (headF && isHeadKey(headF)) postsQ = postsQ.eq("head", headF);
  else if (headF === "none") postsQ = postsQ.is("head", null);
  const authorF = sp.get("author");
  if (authorF === "member" || authorF === "staff") postsQ = postsQ.eq("author_kind", authorF);
  postsQ = postsQ.range((page - 1) * POST_PAGE, page * POST_PAGE - 1);
  const nowIso = new Date().toISOString();
  const [flags, drafts, posts, bans, examples, ai, settings, allPosts, cPosted, cScheduled, mComments] = await Promise.all([
    a.from("community_flags").select("id, target_kind, target_id, post_id, source, category, level, status, notified_at, created_at").eq("status", "open").order("created_at", { ascending: false }).limit(100),
    a.from("community_ai_comments").select("id, post_id, role, branch_code, draft_body, reply_to_comment_id, created_at").eq("status", "pending").order("created_at").limit(100),
    postsQ,
    a.from("community_bans").select("user_id, until_at, reason, created_at").order("created_at", { ascending: false }).limit(100),
    a.from("community_comment_examples").select("id, kind, role, body, note, source, created_at").order("created_at", { ascending: false }).limit(100),
    a.from("community_ai_comments").select("status"),
    readSettings(true),
    // 예약 현황(대표님 12-02): 글은 게시 시각(created_at)이 되면 저절로 보인다 — 따로 돌아가는 작업이 없어 "올리다 실패"는 없다.
    // 대신 시각이 지났는데 공개가 아닌 글(보류·숨김·삭제)을 따로 보여 주고 "게재"로 다시 올릴 수 있게 한다.
    a.from("community_posts").select("id, n, title, status, is_notice, comment_count, created_at").order("created_at").limit(1000), // 서버가 한 번에 1,000행까지 준다 — 글이 1,000개를 넘으면 나눠 읽기로 바꿀 것
    a.from("community_comments").select("id", { count: "exact", head: true }).lte("created_at", nowIso),
    a.from("community_comments").select("id", { count: "exact", head: true }).gt("created_at", nowIso),
    // 회원 댓글 전체(대표님 12-03: 글·댓글 모두 작성자 확인) — 최근 300개, 상태 상관없이
    a.from("community_comments").select("id, post_id, parent_id, body, status, author_id, created_at").eq("author_kind", "member").order("created_at", { ascending: false }).limit(300),
  ]);
  // 회원 활동 숫자(대표님 12-03). 실패해도 화면 나머지는 그대로.
  let activity: ReturnType<typeof memberStats> | null = null;
  try {
    const [mp, mc] = await Promise.all([memberRows("community_posts"), memberRows("community_comments")]);
    activity = memberStats(mp, mc, Date.now());
  } catch (e) { console.error("[admin] 회원 활동 숫자 읽기 실패:", e instanceof Error ? e.message : "unknown"); }
  // 답 안 한 글·댓글(대표님 12-02). 칸이 아직 없으면(SQL 전) 빈 목록으로.
  let unanswered: Awaited<ReturnType<typeof loadUnanswered>> = { posts: [], comments: [] };
  try { unanswered = await loadUnanswered(); } catch (e) { console.error("[admin] 답 안 한 글 읽기 실패:", e instanceof Error ? e.message : "unknown"); }
  const memberCommentRows = (mComments.data ?? []) as { id: string; post_id: string; parent_id: string | null; body: string; status: string; author_id: string | null; created_at: string }[];
  const inboxPostIds = [...new Set([...unanswered.comments.map((c) => c.post_id), ...memberCommentRows.map((c) => c.post_id)])];
  const { data: inboxPosts } = inboxPostIds.length ? await a.from("community_posts").select("id, n, title").in("id", inboxPostIds) : { data: [] };
  const ipById = new Map((inboxPosts ?? []).map((p) => [p.id as string, p]));
  const pendingByPost = new Map<string, number>();
  const pendingByComment = new Map<string, number>();
  for (const d of drafts.data ?? []) {
    const rc = (d as { reply_to_comment_id?: string | null }).reply_to_comment_id;
    if (rc) pendingByComment.set(rc, (pendingByComment.get(rc) ?? 0) + 1);
    else pendingByPost.set(d.post_id as string, (pendingByPost.get(d.post_id as string) ?? 0) + 1);
  }
  const inbox = {
    // 작성자는 되돌릴 수 없는 코드(U-…)로만 — 같은 사람이 여러 번 썼는지만 알 수 있다. 실제 작성자 확인은 위반 확인·신고 처리 때만(약관 제19조의2 ③).
    posts: unanswered.posts.slice(0, 100).map((p) => ({ authorCode: p.author_id && secret ? pseudonymCode(p.author_id, secret) : null, id: p.id, n: p.n, title: p.title, excerpt: p.body.slice(0, 200), at: p.created_at, aiPending: pendingByPost.get(p.id) ?? 0 })),
    comments: unanswered.comments.slice(0, 200).map((c) => ({ authorCode: c.author_id && secret ? pseudonymCode(c.author_id, secret) : null, id: c.id, postId: c.post_id, postN: ipById.get(c.post_id)?.n ?? null, postTitle: ipById.get(c.post_id)?.title ?? "", excerpt: c.body.slice(0, 300), at: c.created_at, aiPending: pendingByComment.get(c.id) ?? 0 })),
    totalPosts: unanswered.posts.length,
    totalComments: unanswered.comments.length,
  };
  const kstDay = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600_000).toISOString().slice(0, 10);
  const all = (allPosts.data ?? []) as { id: string; n: number; title: string; status: string; is_notice: boolean; comment_count: number; created_at: string }[];
  const due = all.filter((p) => p.created_at <= nowIso);
  const upcoming = all.filter((p) => p.created_at > nowIso);
  const byDay = new Map<string, { day: string; posted: number; scheduled: number }>();
  for (const p of all) {
    const d = kstDay(p.created_at);
    const r = byDay.get(d) ?? { day: d, posted: 0, scheduled: 0 };
    if (p.created_at <= nowIso) r.posted++; else r.scheduled++;
    byDay.set(d, r);
  }
  const schedule = {
    now: nowIso,
    posted: due.filter((p) => p.status === "public").length,
    scheduled: upcoming.length,
    commentsPosted: cPosted.count ?? 0,
    commentsScheduled: cScheduled.count ?? 0,
    notShown: due.filter((p) => p.status !== "public").map((p) => ({ id: p.id, n: p.n, title: p.title, status: p.status, at: p.created_at })),
    upcoming: upcoming.map((p) => ({ id: p.id, n: p.n, title: p.title, status: p.status, at: p.created_at, comments: p.comment_count })),
    byDay: [...byDay.values()],
  };
  // 알림함·검토함에 붙일 글 제목·연번
  const postIds = [...new Set([...(flags.data ?? []).map((f) => f.post_id), ...(drafts.data ?? []).map((d) => d.post_id)].filter(Boolean) as string[])];
  const replyIds = (drafts.data ?? []).map((d) => (d as { reply_to_comment_id?: string | null }).reply_to_comment_id).filter(Boolean) as string[];
  const { data: replyTargets } = replyIds.length ? await a.from("community_comments").select("id, body").in("id", replyIds) : { data: [] };
  const rtById = new Map((replyTargets ?? []).map((c) => [c.id as string, (c.body as string).slice(0, 200)]));
  const { data: titles } = postIds.length ? await a.from("community_posts").select("id, n, title, status, body").in("id", postIds) : { data: [] };
  const byId = new Map((titles ?? []).map((t) => [t.id as string, t]));
  // 알림 대상이 댓글이면 그 댓글 내용도(운영진 판단용, 관리자 화면에만)
  const commentIds = (flags.data ?? []).filter((f) => f.target_kind === "comment").map((f) => f.target_id as string);
  const { data: cmts } = commentIds.length ? await a.from("community_comments").select("id, body, status").in("id", commentIds) : { data: [] };
  const cById = new Map((cmts ?? []).map((c) => [c.id as string, c]));
  const counts = { pending: 0, approved: 0, edited: 0, deleted: 0 } as Record<string, number>;
  for (const r of ai.data ?? []) counts[r.status as string] = (counts[r.status as string] ?? 0) + 1;
  const reviewed = counts.approved + counts.edited + counts.deleted;
  return NextResponse.json(
    {
      flags: (flags.data ?? []).map((f) => {
        const p = byId.get(f.post_id as string);
        const c = cById.get(f.target_id as string);
        return { ...f, postN: p?.n ?? null, postTitle: p?.title ?? "", postStatus: p?.status ?? null, excerpt: (f.target_kind === "comment" ? c?.body : p?.body)?.slice(0, 160) ?? "" };
      }),
      drafts: (drafts.data ?? []).map((d) => ({ ...d, postN: byId.get(d.post_id as string)?.n ?? null, postTitle: byId.get(d.post_id as string)?.title ?? "", postBody: (byId.get(d.post_id as string)?.body as string | undefined)?.slice(0, 400) ?? "", replyTo: rtById.get((d as { reply_to_comment_id?: string | null }).reply_to_comment_id ?? "") ?? null })),
      posts: (posts.data ?? []).map((p) => ({ ...p, author_id: undefined, authorCode: p.author_id && secret ? pseudonymCode(p.author_id as string, secret) : null })),
      postsTotal: posts.count ?? 0,
      postsPage: page,
      postsPageSize: POST_PAGE,
      bans: (bans.data ?? []).map((b) => ({ code: secret ? pseudonymCode(b.user_id as string, secret) : "", userId: b.user_id, until_at: b.until_at, reason: b.reason })),
      examples: examples.data ?? [],
      metrics: { ...counts, approvalRate: reviewed ? Math.round(((counts.approved + counts.edited) / reviewed) * 100) : null, editRate: reviewed ? Math.round((counts.edited / reviewed) * 100) : null },
      settings: { ...settings, toneGuide: settings.toneGuide || TONE_GUIDE_DEFAULT },
      schedule,
      inbox,
      activity,
      memberComments: memberCommentRows.map((c) => ({ id: c.id, postN: ipById.get(c.post_id)?.n ?? null, postTitle: ipById.get(c.post_id)?.title ?? "", reply: !!c.parent_id, excerpt: c.body.slice(0, 300), status: c.status, at: c.created_at, authorCode: c.author_id && secret ? pseudonymCode(c.author_id, secret) : null })),
    },
    no,
  );
}

type Body = Record<string, unknown>;

export async function POST(req: Request) {
  return withUsageScope("admin_community", () => handlePOST(req));
}

async function handlePOST(req: Request) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.res;
  const admin = gate.admin;
  const b = ((await req.json().catch(() => null)) ?? {}) as Body;
  const action = typeof b.action === "string" ? b.action : "";
  const ip = clientIp(req);
  const a = db();
  const id = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
  const blocked = await auditOrBlock(admin, `community_${action}`, { detail: { id, kind: b.kind ?? null }, ip });
  if (blocked) return blocked;
  const done = (extra: Record<string, unknown> = {}) => {
    revalidatePath("/community");
    return NextResponse.json({ ok: true, ...extra }, no);
  };

  switch (action) {
    case "post_status": {
      // 글 숨김·삭제·복구·게재(보류 해제). 사진 주소도 같이 맞춘다.
      const st = b.status as Status;
      if (!id || !["public", "held", "hidden", "deleted"].includes(st)) return bad("잘못된 요청이에요.");
      await setPostStatus(id, st);
      await a.from("community_flags").update({ status: st === "public" ? "kept" : st, handled_by: admin.userId, handled_at: new Date().toISOString() }).eq("target_id", id).eq("status", "open");
      return done();
    }
    case "comment_status": {
      const st = b.status as Status;
      if (!id || !["public", "held", "hidden", "deleted"].includes(st)) return bad("잘못된 요청이에요.");
      const { data: c } = await a.from("community_comments").update({ status: st, updated_at: new Date().toISOString() }).eq("id", id).select("post_id").maybeSingle();
      if (c) await recountComments(c.post_id as string);
      await a.from("community_flags").update({ status: st === "public" ? "kept" : st, handled_by: admin.userId, handled_at: new Date().toISOString() }).eq("target_id", id).eq("status", "open");
      return done();
    }
    case "flag_keep": {
      if (!id) return bad("잘못된 요청이에요.");
      await a.from("community_flags").update({ status: "kept", handled_by: admin.userId, handled_at: new Date().toISOString() }).eq("id", id);
      return done();
    }
    case "pin": {
      // 오늘 하루 고정(KST 자정까지) 또는 해제
      if (!id) return bad("잘못된 요청이에요.");
      await a.from("community_posts").update({ pinned_until: b.on ? endOfKstDay(new Date()) : null }).eq("id", id);
      return done();
    }
    case "crown": {
      // #오늘의쏠톡 직접 올리기·내리기(대표님 12-02). 한 번 손대면 자동 판단이 다시 바꾸지 않는다(crown_locked).
      if (!id) return bad("잘못된 요청이에요.");
      const { error } = await a.from("community_posts").update({ crowned_at: b.on ? new Date().toISOString() : null, crown_locked: true }).eq("id", id);
      return error ? bad("바꾸지 못했어요.", 500) : done();
    }
    case "like_adjust": {
      const delta = Math.trunc(Number(b.delta));
      const kind = b.kind === "comment" ? "comment" : "post";
      if (!id || !delta || Math.abs(delta) > 1000) return bad("조절할 수를 적어 주세요.");
      const { error } = await a.from("community_like_adjusts").insert({ target_kind: kind, target_id: id, delta, admin_id: admin.userId, reason: typeof b.reason === "string" ? b.reason.slice(0, 200) : null });
      if (error) return bad("기록하지 못했어요.", 500);
      const { data: sums } = await a.from("community_like_adjusts").select("delta").eq("target_kind", kind).eq("target_id", id);
      const total = (sums ?? []).reduce((s, r) => s + (r.delta as number), 0);
      await a.from(kind === "post" ? "community_posts" : "community_comments").update({ like_adjust: total }).eq("id", id);
      if (kind === "post") await maybeCrown(id);
      return done({ likeAdjust: total });
    }
    case "settings": {
      const rows: { key: string; value: unknown }[] = [];
      if (typeof b.captureMode === "boolean") rows.push({ key: "capture_mode", value: b.captureMode });
      if (typeof b.aiAutoPublish === "boolean") rows.push({ key: "ai_auto_publish", value: b.aiAutoPublish });
      if (Array.isArray(b.wordlist)) rows.push({ key: "wordlist", value: (b.wordlist as unknown[]).filter((w): w is string => typeof w === "string").map((w) => w.trim()).filter(Boolean).slice(0, 500) });
      if (typeof b.toneGuide === "string") rows.push({ key: "tone_guide", value: b.toneGuide.slice(0, 8000) });
      if (!rows.length) return bad("바꿀 설정이 없어요.");
      const { error } = await a.from("community_settings").upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
      if (error) return bad("저장하지 못했어요.", 500);
      forgetSettings();
      return done();
    }
    case "ban": {
      const userId = typeof b.userId === "string" && UUID.test(b.userId) ? b.userId : null;
      if (!userId) return bad("잘못된 요청이에요.");
      if (b.on) {
        const days = Number(b.days);
        const until = days > 0 ? new Date(Date.now() + days * 86400_000).toISOString() : null;
        await a.from("community_bans").upsert({ user_id: userId, until_at: until, reason: typeof b.reason === "string" ? b.reason.slice(0, 200) : null, admin_id: admin.userId });
      } else await a.from("community_bans").delete().eq("user_id", userId);
      return done();
    }
    case "ban_post_author": {
      // 글·댓글 쓴 사람의 글쓰기 제한(관리자 화면에서 회원 id를 직접 보지 않고)
      const kind = b.kind === "comment" ? "community_comments" : "community_posts";
      if (!id) return bad("잘못된 요청이에요.");
      const { data: t } = await a.from(kind).select("author_id, author_kind").eq("id", id).maybeSingle();
      if (!t?.author_id || t.author_kind !== "member") return bad("회원이 쓴 것이 아니에요.");
      const days = Number(b.days);
      await a.from("community_bans").upsert({ user_id: t.author_id, until_at: days > 0 ? new Date(Date.now() + days * 86400_000).toISOString() : null, reason: typeof b.reason === "string" ? b.reason.slice(0, 200) : null, admin_id: admin.userId });
      return done();
    }
    case "reveal_author": {
      // 실제 작성자 확인(신고 처리·제재용) — 이메일·IP. 열람 기록은 위에서 남겼다.
      const kind = b.kind === "comment" ? "community_comments" : "community_posts";
      if (!id) return bad("잘못된 요청이에요.");
      const { data: t } = await a.from(kind).select("author_id, author_ip").eq("id", id).maybeSingle();
      if (!t?.author_id) return NextResponse.json({ email: null, ip: t?.author_ip ?? null }, no);
      const { data: user } = await a.auth.admin.getUserById(t.author_id as string);
      return NextResponse.json({ email: user.user?.email ?? null, ip: t.author_ip ?? null, code: pseudonymCode(t.author_id as string, adminSecretForCodes()) }, no);
    }
    case "ai_approve": {
      if (!id) return bad("잘못된 요청이에요.");
      const finalBody = typeof b.body === "string" && b.body.trim() ? b.body.trim().slice(0, 300) : null;
      const r = await publishAiComment(id, finalBody, admin.userId);
      return r.ok ? done() : bad(r.error ?? "게재하지 못했어요.");
    }
    case "ai_delete": {
      if (!id) return bad("잘못된 요청이에요.");
      const { data: d } = await a.from("community_ai_comments").update({ status: "deleted", reviewed_by: admin.userId, reviewed_at: new Date().toISOString() }).eq("id", id).eq("status", "pending").select("draft_body, role").maybeSingle();
      // 지운 초안은 피할 예시로(사유가 있으면 함께)
      if (d && typeof b.note === "string" && b.note.trim()) await a.from("community_comment_examples").insert({ kind: "bad", role: d.role, body: d.draft_body, note: b.note.trim().slice(0, 200), source: "staff" });
      return done();
    }
    case "example_add": {
      const kind = b.kind === "bad" ? "bad" : "good";
      const body = typeof b.body === "string" ? b.body.trim().slice(0, 300) : "";
      if (!body) return bad("예시 문장을 적어 주세요.");
      await a.from("community_comment_examples").insert({ kind, role: typeof b.role === "string" ? b.role : null, body, note: typeof b.note === "string" ? b.note.slice(0, 200) : null, source: "staff" });
      return done();
    }
    case "example_delete": {
      if (!id) return bad("잘못된 요청이에요.");
      await a.from("community_comment_examples").delete().eq("id", id);
      return done();
    }
    case "edit_post": {
      // 관리자는 어떤 글이든 수정(대표님 12-02): 제목·본문·말머리·소주제·태그. 글쓴이·상태·게시 시각·사진은 그대로.
      // 공지처럼 말머리·소주제가 없는 글도 있어 비워 둘 수 있다. 금지어·AI 검사는 운영진 글처럼 거치지 않는다(열람 기록에는 남음).
      if (!id) return bad("잘못된 요청이에요.");
      const title = typeof b.title === "string" ? b.title.trim() : "";
      const body = typeof b.body === "string" ? b.body.replace(/\r\n/g, "\n").trim() : "";
      if (!title || [...title].length > TITLE_MAX) return bad(`제목은 1~${TITLE_MAX}자로 적어 주세요.`);
      if (!body || [...body].length > BODY_MAX) return bad(`본문은 1~${BODY_MAX.toLocaleString("ko-KR")}자로 적어 주세요.`);
      const topic = b.topic === "" || b.topic == null ? null : b.topic;
      const head = b.head === "" || b.head == null ? null : b.head;
      if (topic !== null && !isTopicKey(topic) && !isDisplayTopicKey(topic)) return bad("말머리가 이상해요.");
      if (head !== null && !isHeadKey(head)) return bad("소주제가 이상해요.");
      const { data: row, error } = await a.from("community_posts").update({ title, body, topic, head, tags: normalizeTags(b.tags), updated_at: new Date().toISOString() }).eq("id", id).select("n").maybeSingle();
      if (error || !row) return bad("수정하지 못했어요.", 500);
      revalidatePath(`/community/${row.n}`);
      return done({ n: row.n });
    }
    case "staff_reply": {
      // 답 안 한 글·댓글에 운영진이 답하기(대표님 12-02). 표시 없이 캐릭터로. 댓글에 답하면 그 댓글 아래 답글로.
      const postId = typeof b.postId === "string" && UUID.test(b.postId) ? b.postId : null;
      const parentId = typeof b.parentId === "string" && UUID.test(b.parentId) ? b.parentId : null;
      const body = parseCommentBody(b.body);
      if (!postId || !body.ok) return bad(body.ok ? "잘못된 요청이에요." : body.error);
      const ch = typeof b.character === "string" && characterByKey(b.character) ? b.character : null;
      const r = await createComment({ postId, authorId: admin.userId, staff: true, staffCharacter: ch, body: body.value, ip, parentId });
      if (!r.ok) return bad(r.error, r.status ?? 500);
      revalidatePath(`/community/${r.postN}`);
      return done();
    }
    case "reply_skip": {
      // "답 안 해도 됨" — 목록에서만 뺀다(글·댓글은 그대로)
      if (!id) return bad("잘못된 요청이에요.");
      const table = b.kind === "comment" ? "community_comments" : "community_posts";
      const { error } = await a.from(table).update({ reply_skipped_at: new Date().toISOString() }).eq("id", id);
      return error ? bad("처리하지 못했어요. 쏠마을 SQL(답 안 한 글)을 먼저 실행해 주세요.", 500) : done();
    }
    case "staff_post": {
      // 운영진 글(표시 없음 — 대표님 12-02). 캐릭터는 고르거나 자동. #오늘의쏠톡은 고르는 값이 아니라 따봉·댓글 수로 자동(대표님 12-02).
      const parsed = parsePostInput({ ...b, tags: normalizeTags(b.tags) }, { staff: true });
      if (!parsed.ok) return bad(parsed.error);
      const ch = typeof b.character === "string" && characterByKey(b.character) ? b.character : null;
      const r = await createPost({ authorId: admin.userId, staff: true, staffCharacter: ch, input: parsed.value, imagePaths: [], ip });
      if (!r.ok) return bad(r.error, 500);
      if (b.pin) await a.from("community_posts").update({ pinned_until: endOfKstDay(new Date()) }).eq("id", r.id);
      return done({ n: r.n });
    }
    case "staff_comment": {
      const postN = Math.trunc(Number(b.postN));
      const body = parseCommentBody(b.body);
      if (!postN || !body.ok) return bad(body.ok ? "글 번호를 적어 주세요." : body.error);
      const { data: post } = await a.from("community_posts").select("id").eq("n", postN).maybeSingle();
      if (!post) return bad("없는 글 번호예요.");
      const ch = typeof b.character === "string" && characterByKey(b.character) ? b.character : null;
      const r = await createComment({ postId: post.id as string, authorId: admin.userId, staff: true, staffCharacter: ch, body: body.value, ip });
      return r.ok ? done() : bad(r.error, r.status ?? 500);
    }
    default:
      return bad("알 수 없는 요청이에요.");
  }
}
