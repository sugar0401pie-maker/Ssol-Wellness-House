import "server-only";
import { randomUUID } from "node:crypto";
import { moderate, draftAiComments } from "./ai.ts";
import type { ModCategory } from "./aiRules.ts";
import { assignAlias, db, isCrisisText, PRIVATE_BUCKET, readSettings, recordFlag, recountComments, syncImagesForStatus, signedImageUrls } from "./server.ts";
import { bannedWordsMessage, findBannedWords, IMAGE_MAX, initialStatus, normalizeTags, screenText, type Level, type PostInput, type Status } from "./rules.ts";
import { resolveTopic } from "./topics.ts";

// 글·댓글 올리기 흐름(서버). 순서: 걸러내기(연락처·금지어) → 위기 표현(채팅과 같은 기준) → 저장(보류 상태로) → 사진 붙이기 → AI 검사(사진 포함) → 최종 상태 → 알림.
// AI 댓글 초안은 응답을 늦추지 않게 부르는 쪽이 after()로 돌린다(draftAfter).

export const TMP_PREFIX = (userId: string) => `tmp/${userId}/`;

type CreateResult = { ok: true; id: string; n: number; status: Status; crisis: boolean; categories: ModCategory[] } | { ok: false; error: string; status?: number };

export async function createPost(p: {
  authorId: string;
  staff: boolean;
  staffCharacter?: string | null;
  input: PostInput;
  imagePaths: string[]; // 올리기 API가 돌려준 비공개 임시 경로들(tmp/<userId>/...)
  ip: string | null;
}): Promise<CreateResult> {
  const a = db();
  const settings = await readSettings();
  const text = `${p.input.title}\n${p.input.body}`;
  const banned = p.staff ? [] : findBannedWords(text, settings.wordlist);
  if (banned.length) return { ok: false, error: bannedWordsMessage(banned), status: 400 };
  const hits = p.staff ? [] : screenText(text);
  const crisis = p.staff ? false : await isCrisisText(text);

  const paths = p.imagePaths.filter((x) => typeof x === "string" && x.startsWith(TMP_PREFIX(p.authorId))).slice(0, IMAGE_MAX);
  const { data: post, error } = await a
    .from("community_posts")
    .insert({
      head: p.input.head,
      topic: resolveTopic(p.input.topic, null), // #연애는 AI 검사 뒤에 세부 주제로 바꾼다
      title: p.input.title,
      body: p.input.body,
      tags: p.input.tags,
      author_id: p.authorId,
      author_kind: p.staff ? "staff" : "member",
      author_ip: p.ip,
      status: "held", // 검사 끝날 때까지 남에게 안 보이게
      safety_flag: crisis ? "crisis" : null,
    })
    .select("id, n")
    .single();
  if (error || !post) {
    console.error("[community] 글 저장 실패:", error?.code);
    return { ok: false, error: "글을 올리지 못했어요. 잠시 뒤에 다시 해 주세요.", status: 500 };
  }

  // 사진: 임시 경로 → 글 폴더로(아직 비공개 보관함)
  const images: { path: string; bucket: string }[] = [];
  let ord = 0;
  for (const tmp of paths) {
    const ext = tmp.split(".").pop() ?? "jpg";
    const dest = `${post.id}/${++ord}-${randomUUID().slice(0, 8)}.${ext}`;
    const mv = await a.storage.from(PRIVATE_BUCKET).move(tmp, dest);
    if (mv.error) { console.error("[community] 사진 붙이기 실패:", mv.error.message); ord--; continue; }
    const { error: ie } = await a.from("community_images").insert({ post_id: post.id, ord, bucket: "private", path: dest });
    if (ie) console.error("[community] 사진 기록 실패:", ie.code);
    images.push({ path: dest, bucket: "private" });
  }

  // AI 검사(운영진 글은 건너뜀). 실패하면: 사진이 있으면 보류(사람이 확인), 글만 있으면 게재하고 확인 요청을 남긴다.
  const levels: Level[] = hits.map((h) => h.level);
  let categories: ModCategory[] = [];
  let worryCode: string | null = null;
  let aiTags: string[] = [];
  let aiFailed = false;
  if (!p.staff) {
    const urls = images.length ? await signedImageUrls(images) : [];
    const mod = await moderate({ kind: "post", title: p.input.title, body: p.input.body, topic: p.input.topic, imageUrls: urls });
    if (mod) {
      categories = mod.categories;
      worryCode = mod.worryCode;
      aiTags = mod.tags;
      if (mod.categories.length) levels.push(mod.level);
    } else {
      aiFailed = true;
      if (images.length) levels.push("high");
    }
  }
  const status: Status = initialStatus(levels);
  await a.from("community_posts").update({ status, worry_code: worryCode, topic: resolveTopic(p.input.topic, worryCode), tags: normalizeTags([...p.input.tags, ...aiTags]), image_count: images.length, ai_checked_at: p.staff ? null : new Date().toISOString() }).eq("id", post.id);
  if (status === "public") await syncImagesForStatus(post.id, "public");

  const alias = await assignAlias({ postId: post.id, actor: p.staff ? "staff" : "member", userId: p.authorId, isAuthor: true, characterKey: p.staff ? p.staffCharacter ?? null : null });
  if (!alias) console.error("[community] 글쓴이 캐릭터 배정 실패");

  // 알림: 위기 → 즉시, 탐지 → 위험도대로
  const flagBase = { targetKind: "post" as const, targetId: post.id, postId: post.id, postN: post.n as number, status };
  if (crisis) await recordFlag({ ...flagBase, source: "crisis_keyword", category: "crisis", level: "crisis" });
  for (const h of hits) await recordFlag({ ...flagBase, source: h.category === "contact" ? "contact" : "wordlist", category: h.category, level: h.level });
  for (const c of categories) await recordFlag({ ...flagBase, source: "ai", category: c, level: levels[levels.length - 1] ?? "low" });
  if (aiFailed) await recordFlag({ ...flagBase, source: "ai", category: "ai_failed", level: "mid" });

  return { ok: true, id: post.id as string, n: post.n as number, status, crisis, categories };
}

// 글을 올린 뒤(응답을 보낸 뒤) AI 댓글 초안을 만든다.
export async function draftAfter(postId: string, categories: ModCategory[]): Promise<void> {
  const { data } = await db().from("community_posts").select("id, n, head, topic, title, body, worry_code, safety_flag, status, author_kind").eq("id", postId).maybeSingle();
  if (!data || data.author_kind === "staff" || data.status === "deleted" || data.status === "hidden") return;
  await draftAiComments(data as Parameters<typeof draftAiComments>[0], categories);
}

// 글 수정: 같은 걸러내기를 다시. 보류였다면 다시 검사.
export async function updatePost(p: { postId: string; authorId: string; input: PostInput }): Promise<{ ok: boolean; status?: Status; crisis?: boolean; error?: string }> {
  const a = db();
  const settings = await readSettings();
  const { data: post } = await a.from("community_posts").select("id, n, status, author_id, image_count").eq("id", p.postId).maybeSingle();
  if (!post || post.author_id !== p.authorId || post.status === "deleted" || post.status === "hidden") return { ok: false, error: "수정할 수 없는 글이에요." };
  const text = `${p.input.title}\n${p.input.body}`;
  const banned = findBannedWords(text, settings.wordlist);
  if (banned.length) return { ok: false, error: bannedWordsMessage(banned) };
  const hits = screenText(text);
  const crisis = await isCrisisText(text);
  const levels: Level[] = hits.map((h) => h.level);
  const { data: imgs } = await a.from("community_images").select("path, bucket").eq("post_id", p.postId);
  const mod = await moderate({ kind: "post", title: p.input.title, body: p.input.body, topic: p.input.topic, imageUrls: imgs?.length ? await signedImageUrls(imgs as { path: string; bucket: string }[]) : [] });
  if (mod?.categories.length) levels.push(mod.level);
  if (!mod && (imgs?.length ?? 0) > 0) levels.push("high");
  const status: Status = initialStatus(levels);
  const { error } = await a.from("community_posts").update({ head: p.input.head, topic: resolveTopic(p.input.topic, mod?.worryCode ?? null), title: p.input.title, body: p.input.body, tags: normalizeTags([...p.input.tags, ...(mod?.tags ?? [])]), status, safety_flag: crisis ? "crisis" : null, worry_code: mod?.worryCode ?? null, updated_at: new Date().toISOString() }).eq("id", p.postId);
  if (error) return { ok: false, error: "수정하지 못했어요." };
  await syncImagesForStatus(p.postId, status);
  const base = { targetKind: "post" as const, targetId: p.postId, postId: p.postId, postN: post.n as number, status };
  if (crisis) await recordFlag({ ...base, source: "crisis_keyword", category: "crisis", level: "crisis" });
  for (const h of hits) await recordFlag({ ...base, source: h.category === "contact" ? "contact" : "wordlist", category: h.category, level: h.level });
  for (const c of mod?.categories ?? []) await recordFlag({ ...base, source: "ai", category: c, level: mod!.level });
  return { ok: true, status, crisis };
}

// 상태 바꾸기(삭제·숨김·복구 등) + 사진 주소 맞추기
export async function setPostStatus(postId: string, status: Status): Promise<void> {
  await db().from("community_posts").update({ status, updated_at: new Date().toISOString() }).eq("id", postId);
  await syncImagesForStatus(postId, status);
}

// ───── 댓글 ─────
export async function createComment(p: { postId: string; authorId: string; staff: boolean; staffCharacter?: string | null; body: string; ip: string | null; parentId?: string | null }): Promise<{ ok: true; id: string; status: Status; crisis: boolean; postN: number } | { ok: false; error: string; status?: number }> {
  const a = db();
  const { data: post } = await a.from("community_posts").select("id, n, status, created_at").eq("id", p.postId).maybeSingle();
  // 예약 게시 글은 그 시각 전에는 회원 댓글을 받지 않는다(운영진 댓글은 미리 넣을 수 있음)
  if (!post || post.status !== "public" || (!p.staff && new Date(post.created_at as string).getTime() > Date.now())) return { ok: false, error: "댓글을 달 수 없는 글이에요.", status: 404 };
  // 답글(대댓글, 대표님 12-02): 같은 글의 보이는 댓글에만, 한 단계까지(답글에 단 답글은 그 위 댓글에 붙인다)
  let parentId: string | null = null;
  if (p.parentId) {
    const { data: parent } = await a.from("community_comments").select("id, post_id, parent_id, status, created_at").eq("id", p.parentId).maybeSingle();
    if (!parent || parent.post_id !== p.postId || parent.status !== "public" || new Date(parent.created_at as string).getTime() > Date.now()) return { ok: false, error: "답글을 달 수 없는 댓글이에요.", status: 404 };
    parentId = (parent.parent_id as string | null) ?? (parent.id as string);
  }
  const settings = await readSettings();
  const banned = p.staff ? [] : findBannedWords(p.body, settings.wordlist);
  if (banned.length) return { ok: false, error: bannedWordsMessage(banned), status: 400 };
  const hits = p.staff ? [] : screenText(p.body);
  const crisis = p.staff ? false : await isCrisisText(p.body);
  const status: Status = initialStatus(hits.map((h) => h.level));
  const alias = await assignAlias({ postId: p.postId, actor: p.staff ? "staff" : "member", userId: p.authorId, characterKey: p.staff ? p.staffCharacter ?? null : null });
  if (!alias) return { ok: false, error: "댓글을 올리지 못했어요.", status: 500 };
  const { data: c, error } = await a
    .from("community_comments")
    .insert({ post_id: p.postId, parent_id: parentId, alias_id: alias.id, author_id: p.authorId, author_kind: p.staff ? "staff" : "member", author_ip: p.ip, body: p.body, status, safety_flag: crisis ? "crisis" : null })
    .select("id")
    .single();
  if (error || !c) return { ok: false, error: "댓글을 올리지 못했어요.", status: 500 };
  await recountComments(p.postId);
  const base = { targetKind: "comment" as const, targetId: c.id as string, postId: p.postId, postN: post.n as number, status };
  if (crisis) await recordFlag({ ...base, source: "crisis_keyword", category: "crisis", level: "crisis" });
  for (const h of hits) await recordFlag({ ...base, source: h.category === "contact" ? "contact" : "wordlist", category: h.category, level: h.level });
  return { ok: true, id: c.id as string, status, crisis, postN: post.n as number };
}

// 댓글 AI 검사(응답 뒤). 높음이면 보류로 바꾼다.
// 돌려주는 값: 잡힌 문제 종류(없으면 빈 목록). 검사가 실패하면 null — 그때는 답글 초안도 만들지 않는다(안전한 쪽).
export async function moderateCommentAfter(commentId: string, postId: string, postN: number, body: string): Promise<ModCategory[] | null> {
  const mod = await moderate({ kind: "comment", body });
  if (!mod) return null;
  if (!mod.categories.length) return [];
  let status: Status = "public";
  if (mod.level === "high") {
    status = "held";
    await db().from("community_comments").update({ status }).eq("id", commentId);
    await recountComments(postId);
  }
  for (const c of mod.categories) await recordFlag({ targetKind: "comment", targetId: commentId, postId, postN, source: "ai", category: c, level: mod.level, status });
  return mod.categories;
}
