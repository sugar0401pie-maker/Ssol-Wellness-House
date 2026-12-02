import "server-only";
import { communityJson } from "@/lib/ai/communityModel";
import { DISPLAY_TOPICS, HEADS, TOPICS, isTopicKey, topicsForDisplay } from "./topics.ts";
import { aiCommentPublishAt, cleanAiComment, isRole, planRoles, ROLE_LABELS, type ModCategory, type Role } from "./aiRules.ts";
import { normalizeTags, type Level } from "./rules.ts";
import { TONE_GUIDE_DEFAULT } from "./toneGuide.ts";
import { assignAlias, db, readSettings, recountComments, signedImageUrls } from "./server.ts";

// 쏠마을 AI(문제 글 검사 · 주제/태그 추천 · AI 댓글 초안). 위기 표현은 여기서 판단하지 않는다 — 채팅과 같은 직접 표현 기준(server.ts isCrisisText)만 쓴다.
const MOD_CATEGORIES: ModCategory[] = ["slander", "hate", "privacy", "sexual", "spam", "expert", "diet", "none"];
const isModCategory = (v: unknown): v is ModCategory => typeof v === "string" && (MOD_CATEGORIES as string[]).includes(v);

const topicLabel = (key: string) => TOPICS.find((t) => t.key === key)?.label ?? DISPLAY_TOPICS.find((t) => t.key === key)?.label ?? key;
const headLabel = (key: string) => HEADS.find((h) => h.key === key)?.label ?? key;

async function intentsForTopic(topic: string): Promise<{ id: string; name: string }[]> {
  const keys = isTopicKey(topic) ? [topic] : topicsForDisplay([topic]);
  const codes = TOPICS.filter((t) => keys.includes(t.key)).flatMap((t) => [...t.codes]);
  if (!codes.length) return [];
  const { data, error } = await db().from("sw_ob_worry_intents").select("intent_id, name").or(codes.map((c) => `intent_id.like.${c}-%`).join(",")).limit(80);
  if (error) console.error("[community] 세부 고민 읽기 실패:", error.code);
  return (data ?? []).map((r) => ({ id: r.intent_id as string, name: r.name as string }));
}

export type Moderation = { level: Level; categories: ModCategory[]; worryCode: string | null; tags: string[] };

// 글·댓글 검사. 사진이 있으면 함께 본다. 실패하면 null(부르는 쪽이 안전한 쪽으로 처리).
export async function moderate(p: { kind: "post" | "comment"; title?: string; body: string; topic?: string; imageUrls?: string[] }): Promise<Moderation | null> {
  const intents = p.kind === "post" && p.topic ? await intentsForTopic(p.topic) : [];
  const system = `너는 익명 커뮤니티 "쏠마을"의 게시물 검사 도우미야. 글을 지우거나 고치지 말고 판정만 JSON으로 돌려줘.
categories(해당하는 것 모두): slander(특정 회원·서비스 비방·명예훼손), hate(욕설·비하·혐오), privacy(타인의 이름+연락처·계좌·주소, 사진 속 개인정보, 얼굴이 뚜렷한 타인 사진), sexual(음란물·불법촬영물 의심, 그런 링크), spam(광고·홍보·도배, 사진 속 QR·연락처 광고), expert(진단·치료·약·투자·법률 판단을 요구하거나 단정하는 글), diet(식사·체중·다이어트 주제), none(해당 없음).
level: high = 음란물·불법촬영물 의심, 개인정보 노출, 명백한 비방·혐오 / mid = 욕설·비하, 광고·도배, 전문 조언성 / low = 그 밖에 조금 신경 쓰이는 점 / 문제없으면 low에 categories ["none"].
일상의 힘든 마음·고민 털어놓기는 문제가 아니야. 자해·위기 여부는 판단하지 마(따로 처리해).
${intents.length ? `worry_code: 글의 고민에 가장 가까운 세부 고민 id 하나(없으면 null). 후보: ${intents.map((i) => `${i.id}=${i.name}`).join(" / ")}` : "worry_code: null"}
${p.kind === "post" ? "tags: 글의 세부 고민을 나타내는 짧은 한국어 낱말 최대 10개(예: 권태기, 연락, 서운함, 이직, 타이밍). #은 붙이지 말고, 이름·연락처 같은 개인정보는 태그로 만들지 마." : "tags: []"}
형식(JSON): {"level":"low|mid|high","categories":["..."],"worry_code":null,"tags":["..."]}`;
  const user = p.kind === "post" ? `제목: ${p.title ?? ""}\n본문:\n${p.body}` : `댓글:\n${p.body}`;
  const r = await communityJson<{ level?: unknown; categories?: unknown; worry_code?: unknown; tags?: unknown }>({ feature: "community_moderation", system, user, imageUrls: p.imageUrls, maxOutputTokens: 900 });
  if (!r) return null;
  const level: Level = r.level === "high" || r.level === "mid" ? r.level : "low";
  const categories = (Array.isArray(r.categories) ? r.categories : []).filter(isModCategory).filter((c) => c !== "none");
  const worryCode = typeof r.worry_code === "string" && intents.some((i) => i.id === r.worry_code) ? r.worry_code : null;
  return { level: categories.length ? level : "low", categories, worryCode, tags: p.kind === "post" ? normalizeTags(r.tags) : [] };
}

// 글쓰기 화면: 고민 주제 미리 고르기 + 태그 추천(최대 10개).
export async function suggestTopicTags(p: { title: string; body: string }): Promise<{ topic: string | null; tags: string[] } | null> {
  const system = `너는 익명 커뮤니티 "쏠마을"의 글쓰기 도우미야. 글에 맞는 고민 주제 하나와 태그를 골라 JSON으로 돌려줘.
고민 주제(key=이름): ${TOPICS.map((t) => `${t.key}=${t.label}`).join(", ")}
태그: 글의 세부 고민을 나타내는 짧은 한국어 낱말 최대 10개(예: 권태기, 연락, 서운함, 이직, 타이밍). #은 붙이지 마. 이름·연락처 같은 개인정보는 태그로 만들지 마.
형식: {"topic":"key","tags":["..."]}`;
  const r = await communityJson<{ topic?: unknown; tags?: unknown }>({ feature: "community_suggest", system, user: `제목: ${p.title}\n본문:\n${p.body}`.slice(0, 4000), maxOutputTokens: 700, timeoutMs: 15000 });
  if (!r) return null;
  return { topic: isTopicKey(r.topic) ? (r.topic as string) : null, tags: normalizeTags(r.tags) };
}

// ───── 쏘웰라 AI 댓글 초안 ─────
type PostForAi = { id: string; n: number; head: string; topic: string; title: string; body: string; worry_code: string | null; safety_flag: string | null; status: string };

export async function draftAiComments(post: PostForAi, categories: ModCategory[]): Promise<number> {
  const a = db();
  const { data: imgs } = await a.from("community_images").select("path, bucket").eq("post_id", post.id).order("ord");
  const hasQuote = /['"‘’“”「」]/.test(post.body);
  const plan = planRoles({ head: post.head, topic: post.topic, bodyLength: [...post.body].length, safetyFlag: post.safety_flag, categories, hasReadingMaterial: hasQuote || (imgs?.length ?? 0) > 0 });
  if (plan.skip) return 0;

  const [settings, examples, branches] = await Promise.all([
    readSettings(),
    a.from("community_comment_examples").select("kind, head, topic, role, body, note").order("created_at", { ascending: false }).limit(60),
    post.worry_code ? a.from("sw_ob_sub_branches").select("branch_id, sentence").eq("sub_id", post.worry_code).order("rank").limit(8) : Promise.resolve({ data: [] as { branch_id: string; sentence: string }[] }),
  ]);
  const ex = (examples.data ?? []) as { kind: string; head: string | null; topic: string | null; role: string | null; body: string; note: string | null }[];
  const sameFirst = (rows: typeof ex) => [...rows.filter((e) => e.topic === post.topic || e.head === post.head), ...rows.filter((e) => e.topic !== post.topic && e.head !== post.head)];
  const good = sameFirst(ex.filter((e) => e.kind === "good")).slice(0, 10);
  const bad = ex.filter((e) => e.kind === "bad").slice(0, 8);
  const branchList = (branches.data ?? []) as { branch_id: string; sentence: string }[];
  const reading = plan.roles.includes("reading");
  const imageUrls = reading && imgs?.length ? await signedImageUrls(imgs as { path: string; bucket: string }[]) : [];

  const system = `너는 익명 커뮤니티 "쏠마을"에서 쏘웰라 AI로 댓글을 다는 역할이야. 아래 톤 가이드를 꼭 지켜.
${settings.toneGuide || TONE_GUIDE_DEFAULT}

${good.length ? `[좋은 댓글 예시]\n${good.map((e) => `- (${e.role ?? ""}) ${e.body}`).join("\n")}` : ""}
${bad.length ? `[운영진이 고친·피할 예시]\n${bad.map((e) => `- ${e.body}${e.note ? ` (${e.note})` : ""}`).join("\n")}` : ""}

이번 글에 달 댓글 역할(이 순서로 하나씩): ${plan.roles.map((r) => `${r}=${ROLE_LABELS[r]}`).join(", ")}
${branchList.length ? `이 고민의 갈래(기저 생각 역할에서 1~2개를 반말로 녹여. branch_code에 그 id를 적어): ${branchList.map((b) => `${b.branch_id}=${b.sentence}`).join(" / ")}` : "기저 생각 역할이 있으면 글에서 읽히는 마음을 한 문장으로. branch_code는 null."}
${reading ? (imageUrls.length ? "해석 보충은 첨부 사진·본문에 실제로 적힌 결과 문장만 짚어." : "해석 보충은 본문에 따옴표로 적힌 결과 문장만 짚어. 없으면 그 역할은 빼.") : ""}
JSON으로만 답해. 형식: {"comments":[{"role":"empathy","body":"...","branch_code":null}]}`;
  const user = `말머리: ${headLabel(post.head)} / 고민 주제: ${topicLabel(post.topic)}\n제목: ${post.title}\n본문:\n${post.body}`.slice(0, 6000);
  const r = await communityJson<{ comments?: unknown }>({ feature: "community_comments", system, user, imageUrls, maxOutputTokens: 1600, timeoutMs: 30000 });
  if (!r || !Array.isArray(r.comments)) return 0;

  const rows: { post_id: string; role: Role; branch_code: string | null; draft_body: string; model: string | null }[] = [];
  const allowed = new Set<Role>(plan.roles);
  const branchIds = new Set(branchList.map((b) => b.branch_id));
  for (const c of r.comments as { role?: unknown; body?: unknown; branch_code?: unknown }[]) {
    if (!isRole(c.role) || !allowed.has(c.role)) continue;
    const body = cleanAiComment(c.body);
    if (!body) continue;
    rows.push({ post_id: post.id, role: c.role, branch_code: typeof c.branch_code === "string" && branchIds.has(c.branch_code) ? c.branch_code : null, draft_body: body, model: process.env.COMMUNITY_MODEL || process.env.CHAT_MODEL || "gpt-5.6-luna" });
    allowed.delete(c.role);
  }
  if (!rows.length) return 0;
  const { data: saved, error } = await a.from("community_ai_comments").insert(rows).select("id");
  if (error) { console.error("[community] AI 댓글 초안 저장 실패:", error.code); return 0; }
  // 자동 게재(안정화 뒤 관리자가 켬): 공개 글이고 문제 탐지가 없을 때만. 그 밖에는 운영진 검토함에서 승인 후 게재.
  if (settings.aiAutoPublish && post.status === "public" && categories.length === 0) {
    for (const s of saved ?? []) await publishAiComment(s.id as string, null, null);
  }
  return rows.length;
}

// ───── 회원 댓글에 다는 답글 초안(대표님 2026-12-02) ─────
// 회원이 댓글을 달면 그 댓글에 답할 쏘웰라 AI 답글 초안 한 개를 만들어 검토함에 넣는다(승인하면 그 댓글 아래 답글로).
// 글 쪽 규칙(planRoles)이 AI 댓글을 막는 글(위기 표현·혐오·식사/체중·#오늘의쏠톡 등)이거나, 댓글 자체에 문제가 잡히면 만들지 않는다.
export async function draftCommentReply(commentId: string, categories: ModCategory[]): Promise<number> {
  if (categories.length) return 0;
  const a = db();
  const { data: c } = await a.from("community_comments").select("id, post_id, parent_id, body, status, safety_flag, author_kind, created_at").eq("id", commentId).maybeSingle();
  if (!c || c.author_kind !== "member" || c.status !== "public" || c.safety_flag) return 0;
  const { data: post } = await a.from("community_posts").select("id, head, topic, title, body, safety_flag, status, is_notice").eq("id", c.post_id).maybeSingle();
  if (!post || post.status !== "public") return 0;
  const plan = planRoles({ head: post.head as string, topic: post.topic as string, bodyLength: [...(post.body as string)].length, safetyFlag: post.safety_flag as string | null, categories: [], hasReadingMaterial: false });
  if (plan.skip) return 0;
  // 같은 줄의 앞 댓글(맥락)
  const top = (c.parent_id as string | null) ?? (c.id as string);
  const { data: thread } = await a.from("community_comments").select("body, author_kind, created_at").or(`id.eq.${top},parent_id.eq.${top}`).eq("status", "public").order("created_at").limit(8);
  const settings = await readSettings();
  const system = `너는 익명 커뮤니티 "쏠마을"에서 쏘웰라 AI로 다른 회원의 댓글에 답글을 다는 역할이야. 아래 톤 가이드를 꼭 지켜.
${settings.toneGuide || TONE_GUIDE_DEFAULT}

이번엔 글이 아니라 [답할 댓글]에 답하는 짧은 답글 하나만 써. 그 댓글의 마음에 먼저 반응하고, 필요하면 가벼운 질문이나 관점 하나를 덧붙여.
JSON으로만 답해. 형식: {"body":"..."}`;
  const ctx = (thread ?? []).filter((t) => t.created_at <= c.created_at).map((t) => `- ${t.author_kind === "member" ? "회원" : "쏘웰라"}: ${(t.body as string).slice(0, 200)}`).join("\n");
  const user = `글 제목: ${post.title}\n글 본문:\n${(post.body as string).slice(0, 1500)}\n\n댓글 줄:\n${ctx}\n\n[답할 댓글]\n${c.body}`.slice(0, 5000);
  const r = await communityJson<{ body?: unknown }>({ feature: "community_comment_reply", system, user, maxOutputTokens: 700, timeoutMs: 25000 });
  const body = r ? cleanAiComment(r.body) : null;
  if (!body) return 0;
  const { data: saved, error } = await a.from("community_ai_comments").insert({ post_id: c.post_id, reply_to_comment_id: c.id, role: "empathy", branch_code: null, draft_body: body, model: process.env.COMMUNITY_MODEL || process.env.CHAT_MODEL || "gpt-5.6-luna" }).select("id").single();
  if (error || !saved) { console.error("[community] 답글 초안 저장 실패:", error?.code); return 0; }
  if (settings.aiAutoPublish) await publishAiComment(saved.id as string, null, null);
  return 1;
}

// 초안 게재(운영진 승인·수정 또는 자동). 캐릭터로만 표시된다(대표님 12-02: 🌟 없앰).
export async function publishAiComment(aiId: string, finalBody: string | null, adminId: string | null): Promise<{ ok: boolean; error?: string }> {
  const a = db();
  const { data: ai } = await a.from("community_ai_comments").select("id, post_id, draft_body, status, role, reply_to_comment_id").eq("id", aiId).maybeSingle();
  if (!ai) return { ok: false, error: "없는 초안이에요." };
  if (ai.status !== "pending") return { ok: false, error: "이미 처리한 초안이에요." };
  const body = finalBody ? cleanAiComment(finalBody) ?? finalBody.trim().slice(0, 300) : (ai.draft_body as string);
  // 답글 초안이면 그 댓글 줄(맨 위 댓글) 아래로, 바로 게시. 답할 댓글이 지워졌거나 숨겨졌으면 올리지 않는다.
  let parentId: string | null = null;
  if (ai.reply_to_comment_id) {
    const { data: target } = await a.from("community_comments").select("id, parent_id, status").eq("id", ai.reply_to_comment_id).maybeSingle();
    if (!target || target.status !== "public") return { ok: false, error: "답할 댓글이 지금 보이지 않아요." };
    parentId = (target.parent_id as string | null) ?? (target.id as string);
  }
  const alias = await assignAlias({ postId: ai.post_id as string, actor: "ai", userId: null });
  if (!alias) return { ok: false, error: "캐릭터를 배정하지 못했어요." };
  // 시간차: 이 글에 이미 달린(또는 예약된) AI 댓글 수와 가장 늦은 시각을 보고 정한다
  const { data: prevAi } = await a.from("community_comments").select("created_at").eq("post_id", ai.post_id).eq("author_kind", "ai").order("created_at", { ascending: false });
  const at = parentId ? Date.now() : aiCommentPublishAt({ existing: prevAi?.length ?? 0, latestMs: prevAi?.[0] ? new Date(prevAi[0].created_at as string).getTime() : null, nowMs: Date.now() });
  const { data: c, error } = await a.from("community_comments").insert({ post_id: ai.post_id, parent_id: parentId, alias_id: alias.id, author_id: null, author_kind: "ai", body, created_at: new Date(at).toISOString() }).select("id").single();
  if (error || !c) return { ok: false, error: "댓글을 올리지 못했어요." };
  await a.from("community_ai_comments").update({ status: finalBody ? "edited" : "approved", final_body: body, comment_id: c.id, reviewed_by: adminId, reviewed_at: new Date().toISOString() }).eq("id", aiId);
  await recountComments(ai.post_id as string);
  // 승인·수정한 결과는 좋은 예시로 쌓는다(기획서 6.3 학습 단계 2)
  if (adminId) {
    const { data: post } = await a.from("community_posts").select("head, topic, title").eq("id", ai.post_id).maybeSingle();
    await a.from("community_comment_examples").insert({ kind: "good", head: post?.head ?? null, topic: post?.topic ?? null, post_summary: post?.title ?? null, role: ai.role ?? null, body, source: "approved" });
  }
  return { ok: true };
}
