import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { withUsageScope } from "@/lib/ai/usage";
import { adminSecretForCodes, auditOrBlock, clientIp, requireAdmin } from "@/lib/admin/server";
import { pseudonymCode } from "@/lib/admin/privacy";
import { publishAiComment } from "@/lib/community/ai";
import { createComment, createPost, setPostStatus } from "@/lib/community/publish";
import { db, forgetSettings, maybeCrown, readSettings, recountComments } from "@/lib/community/server";
import { endOfKstDay, normalizeTags, parseCommentBody, parsePostInput, type Status } from "@/lib/community/rules";
import { characterByKey } from "@/lib/community/characters";
import { TONE_GUIDE_DEFAULT } from "@/lib/community/toneGuide";
import { UUID } from "@/lib/community/http";

// 쏠마을 관리(관리자 화면 "쏠마을" 칸). 관리자 계정 + 관리자 암호가 있어야 한다(requireAdmin).
// 작성 회원은 되돌릴 수 없는 코드(U-…)와 IP로만 보여 준다. 실제 작성자를 확인하거나 무언가를 바꾸면 열람 기록을 먼저 남긴다.
export const runtime = "nodejs";
export const maxDuration = 60;

const no = { headers: { "Cache-Control": "no-store" } };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.res;
  const a = db();
  const secret = adminSecretForCodes();
  const u = new URL(req.url);
  const status = u.searchParams.get("status");
  let postsQ = a.from("community_posts").select("id, n, head, topic, title, status, safety_flag, author_id, author_kind, author_ip, report_count, like_count, like_adjust, comment_count, image_count, pinned_until, crowned_at, crown_locked, created_at").order("n", { ascending: false }).limit(200);
  if (status === "public" || status === "held" || status === "hidden" || status === "deleted") postsQ = postsQ.eq("status", status);
  const [flags, drafts, posts, bans, examples, ai, settings] = await Promise.all([
    a.from("community_flags").select("id, target_kind, target_id, post_id, source, category, level, status, notified_at, created_at").eq("status", "open").order("created_at", { ascending: false }).limit(100),
    a.from("community_ai_comments").select("id, post_id, role, branch_code, draft_body, created_at").eq("status", "pending").order("created_at").limit(100),
    postsQ,
    a.from("community_bans").select("user_id, until_at, reason, created_at").order("created_at", { ascending: false }).limit(100),
    a.from("community_comment_examples").select("id, kind, role, body, note, source, created_at").order("created_at", { ascending: false }).limit(100),
    a.from("community_ai_comments").select("status"),
    readSettings(true),
  ]);
  // 알림함·검토함에 붙일 글 제목·연번
  const postIds = [...new Set([...(flags.data ?? []).map((f) => f.post_id), ...(drafts.data ?? []).map((d) => d.post_id)].filter(Boolean) as string[])];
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
      drafts: (drafts.data ?? []).map((d) => ({ ...d, postN: byId.get(d.post_id as string)?.n ?? null, postTitle: byId.get(d.post_id as string)?.title ?? "", postBody: (byId.get(d.post_id as string)?.body as string | undefined)?.slice(0, 400) ?? "" })),
      posts: (posts.data ?? []).map((p) => ({ ...p, author_id: undefined, authorCode: p.author_id && secret ? pseudonymCode(p.author_id as string, secret) : null })),
      bans: (bans.data ?? []).map((b) => ({ code: secret ? pseudonymCode(b.user_id as string, secret) : "", userId: b.user_id, until_at: b.until_at, reason: b.reason })),
      examples: examples.data ?? [],
      metrics: { ...counts, approvalRate: reviewed ? Math.round(((counts.approved + counts.edited) / reviewed) * 100) : null, editRate: reviewed ? Math.round((counts.edited / reviewed) * 100) : null },
      settings: { ...settings, toneGuide: settings.toneGuide || TONE_GUIDE_DEFAULT },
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
      const { data: c } = await a.from("community_comments").update({ status: st }).eq("id", id).select("post_id").maybeSingle();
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
    case "staff_post": {
      // 운영진 글(🌟). 캐릭터는 고르거나 자동. #오늘의쏠톡은 고르는 값이 아니라 따봉·댓글 수로 자동(대표님 12-02).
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
