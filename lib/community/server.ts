import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeAccess } from "@/lib/billing/access";
import { getSafetyData } from "@/lib/safety/rules";
import { findKeywordHits } from "@/lib/safety/keywordCheck";
import { explicitDecision } from "@/lib/safety/combine";
import { sendEmail } from "@/lib/email/resend";
import { SITE_URL } from "@/lib/seo/paths";
import { pickAlias } from "./alias.ts";
import { decideStar, type Star } from "./characters.ts";
import { alertChannels, alertText } from "./alerts.ts";
import { crownReached, type Level } from "./rules.ts";

// 쏠마을 서버 공통(서버만). 표는 모두 service_role로 읽고 쓴다 — 작성자 id·IP가 브라우저로 나가지 않게, 화면으로 보내는 값은 각 API가 골라서 만든다.
export const db = () => createAdminClient();
export const PUBLIC_BUCKET = "community-images";
export const PRIVATE_BUCKET = "community-images-private";

// ───── 설정(1분 캐시) ─────
export type Settings = { captureMode: boolean; wordlist: string[]; aiAutoPublish: boolean; toneGuide: string };
let settingsCache: { at: number; value: Settings } | null = null;
export async function readSettings(fresh = false): Promise<Settings> {
  if (!fresh && settingsCache && Date.now() - settingsCache.at < 60_000) return settingsCache.value;
  const { data, error } = await db().from("community_settings").select("key, value");
  if (error) console.error("[community] 설정 읽기 실패:", error.code);
  const m = new Map((data ?? []).map((r) => [r.key as string, r.value as unknown]));
  const value: Settings = {
    captureMode: m.get("capture_mode") === true,
    wordlist: Array.isArray(m.get("wordlist")) ? (m.get("wordlist") as unknown[]).filter((w): w is string => typeof w === "string") : [],
    aiAutoPublish: m.get("ai_auto_publish") === true,
    toneGuide: typeof m.get("tone_guide") === "string" ? (m.get("tone_guide") as string) : "",
  };
  settingsCache = { at: Date.now(), value };
  return value;
}
export const forgetSettings = () => { settingsCache = null; };

// ───── 별 표시(✨·💫) — 읽기만 ─────
// ✨: 지금 쏘웰라를 쓸 수 있는 상태(이용권·무료체험·리워드, 대표님 11-30). loadAccessStatus는 처음 부르면 무료체험 시작일을 기록하므로 쓰지 않고,
// 같은 표를 읽어 computeAccess만 한다. 쏘웰라를 한 번도 열지 않아 시작일이 비어 있으면 ✨ 없음(쏠마을만 들러도 체험이 시작되지 않게).
// 💫: 어떤 유료 테스트든 결제한 적이 있으면(대표님 11-30) — 퀴즈 주문·사주·타로·점성술(모두 다른 앱 소유 표, 읽기만).
export async function memberStar(userId: string): Promise<Star> {
  const a = db();
  const [prof, ents, report, order, saju, tarot, astro] = await Promise.all([
    a.from("profiles").select("trial_started_at").eq("user_id", userId).maybeSingle(),
    a.from("chat_entitlements").select("status, expires_at").eq("user_id", userId),
    a.from("ssol_reports").select("id").eq("user_id", userId).eq("status", "ready").limit(1).maybeSingle(),
    a.from("ssol_orders").select("order_id").eq("user_id", userId).eq("status", "paid").limit(1).maybeSingle(),
    a.from("saju_results").select("id").eq("user_id", userId).not("paid_at", "is", null).limit(1).maybeSingle(),
    a.from("tarot_sessions").select("id").eq("user_id", userId).not("paid_at", "is", null).limit(1).maybeSingle(),
    a.from("astro_results").select("id").eq("user_id", userId).not("paid_at", "is", null).limit(1).maybeSingle(),
  ]);
  for (const [name, r] of Object.entries({ prof, ents, report, order, saju, tarot, astro })) {
    if (r.error) console.error(`[community] 별 판정 읽기 실패(${name}):`, r.error.code);
  }
  let isPro = false;
  const started = (prof.data as { trial_started_at?: string | null } | null)?.trial_started_at ?? null;
  const entitlements = ((ents.data ?? []) as { status: string; expires_at: string | null }[]).map((e) => ({ status: e.status as "pending" | "active" | "canceled" | "expired", expiresAt: e.expires_at }));
  if (started || entitlements.some((e) => e.status === "active")) {
    isPro = computeAccess({ trialStartedAt: started ?? new Date(0).toISOString(), entitlements, hasReport: !!report.data, now: new Date() }).allowed;
  }
  const hasPaidTest = !!(order.data || saju.data || tarot.data || astro.data);
  return decideStar({ actor: "member", isPro, hasPaidTest });
}

// ───── 글마다 캐릭터 ─────
// 회원은 그 글에서 이미 받은 캐릭터가 있으면 그대로. 없으면 뽑아서 저장(동시에 같은 캐릭터를 뽑으면 unique가 막아 한 번 더).
export type AliasRow = { id: string; character_key: string; dup_no: number; star: Star; actor_kind: "member" | "staff" | "ai"; is_author: boolean; user_id: string | null };
export async function assignAlias(p: { postId: string; actor: "member" | "staff" | "ai"; userId: string | null; isAuthor?: boolean; characterKey?: string | null }): Promise<AliasRow | null> {
  const a = db();
  if (p.actor === "member" && p.userId) {
    const { data: mine } = await a.from("community_aliases").select("id, character_key, dup_no, star, actor_kind, is_author, user_id").eq("post_id", p.postId).eq("user_id", p.userId).eq("actor_kind", "member").maybeSingle();
    if (mine) return mine as AliasRow;
  }
  const star: Star = p.actor === "member" && p.userId ? await memberStar(p.userId) : decideStar({ actor: p.actor, isPro: false, hasPaidTest: false });
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: used } = await a.from("community_aliases").select("character_key, dup_no").eq("post_id", p.postId);
    const usedList = (used ?? []).map((u) => ({ characterKey: u.character_key as string, dupNo: u.dup_no as number }));
    let pick = pickAlias(usedList);
    if (p.characterKey && attempt === 0) {
      const taken = usedList.filter((u) => u.characterKey === p.characterKey).map((u) => u.dupNo);
      pick = { characterKey: p.characterKey as typeof pick.characterKey, dupNo: taken.length ? Math.max(...taken) + 1 : 1 };
    }
    const { data, error } = await a
      .from("community_aliases")
      .insert({ post_id: p.postId, user_id: p.userId, actor_kind: p.actor, character_key: pick.characterKey, dup_no: pick.dupNo, star, is_author: !!p.isAuthor })
      .select("id, character_key, dup_no, star, actor_kind, is_author, user_id")
      .single();
    if (!error) return data as AliasRow;
    if (error.code !== "23505") { console.error("[community] 캐릭터 저장 실패:", error.code); return null; }
    if (p.actor === "member" && p.userId) {
      const { data: mine } = await a.from("community_aliases").select("id, character_key, dup_no, star, actor_kind, is_author, user_id").eq("post_id", p.postId).eq("user_id", p.userId).eq("actor_kind", "member").maybeSingle();
      if (mine) return mine as AliasRow;
    }
  }
  return null;
}

// ───── 위기 표현 = 쏘웰라 채팅과 같은 기준(직접 쓴 표현만, AI 호출 없음) ─────
// 채팅이 AI 분류 전에 쓰는 explicitDecision을 그대로 부른다. 위기·폭력 경로로 가는 글이면 crisis.
export async function isCrisisText(text: string): Promise<boolean> {
  try {
    const { rules } = await getSafetyData();
    const d = explicitDecision(text, findKeywordHits(text, rules));
    return d?.route === "crisis" || d?.route === "violence";
  } catch (e) {
    console.error("[community] 위기 판정 실패:", e instanceof Error ? e.message : "unknown");
    return false;
  }
}

// ───── 탐지 기록 + 운영진 알림(슬랙·메일) ─────
const SLACK = () => process.env.SLACK_COMMUNITY_WEBHOOK_URL;
export const ALERT_EMAIL = () => process.env.COMMUNITY_ALERT_EMAIL || process.env.FEEDBACK_NOTIFY_EMAIL || "contact@ssolwellness.com";
export const adminLink = (postN?: number | null) => `${SITE_URL}/admin/community${postN ? `?edit=${postN}` : ""}`; // 12-02: 쏠마을 관리가 별도 페이지로

export async function sendSlack(text: string): Promise<boolean> {
  const url = SLACK();
  if (!url) return false;
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(8000) });
    if (!res.ok) console.error("[community] 슬랙 알림 실패:", res.status);
    return res.ok;
  } catch {
    console.error("[community] 슬랙 알림 실패: network");
    return false;
  }
}

export async function recordFlag(p: {
  targetKind: "post" | "comment" | "image";
  targetId: string;
  postId: string;
  postN: number | null;
  source: "wordlist" | "contact" | "crisis_keyword" | "report" | "ai";
  category: string;
  level: Level;
  status: string; // 대상의 지금 상태(알림 문구용)
}): Promise<void> {
  const a = db();
  const ch = alertChannels(p.level, p.category);
  const text = alertText({ level: p.level, category: p.category, targetKind: p.targetKind, status: p.status, link: adminLink(p.postN) });
  let notified = false;
  if (ch.slack) notified = (await sendSlack(text)) || notified;
  if (ch.email) notified = (await sendEmail({ to: ALERT_EMAIL(), subject: `[쏠마을] ${p.level === "crisis" ? "위기 표현" : "확인이 필요한 글"}`, text })).ok || notified;
  const { error } = await a.from("community_flags").insert({
    target_kind: p.targetKind,
    target_id: p.targetId,
    post_id: p.postId,
    source: p.source,
    category: p.category,
    level: p.level,
    notified_at: notified ? new Date().toISOString() : null,
  });
  if (error) console.error("[community] 탐지 기록 실패:", error.code);
}

// ───── 사진 보관함 ─────
export function publicImageUrl(path: string): string {
  return db().storage.from(PUBLIC_BUCKET).getPublicUrl(path).data.publicUrl;
}

// 보관함 사이 옮기기(공개 ↔ 비공개). 다운로드 → 올리기 → 지우기(같은 경로).
export async function moveImage(path: string, from: "public" | "private", to: "public" | "private"): Promise<boolean> {
  if (from === to) return true;
  const s = db().storage;
  const src = from === "public" ? PUBLIC_BUCKET : PRIVATE_BUCKET;
  const dst = to === "public" ? PUBLIC_BUCKET : PRIVATE_BUCKET;
  const { data, error } = await s.from(src).download(path);
  if (error || !data) { console.error("[community] 사진 옮기기(읽기) 실패:", error?.message); return false; }
  const up = await s.from(dst).upload(path, data, { contentType: data.type || "image/jpeg", upsert: true });
  if (up.error) { console.error("[community] 사진 옮기기(쓰기) 실패:", up.error.message); return false; }
  const rm = await s.from(src).remove([path]);
  if (rm.error) console.error("[community] 사진 옮기기(지우기) 실패:", rm.error.message);
  return true;
}

// 글 상태에 맞춰 사진을 옮긴다: 공개 글 → 공개 보관함, 그 밖(보류·숨김·삭제) → 비공개 보관함(주소가 바로 막힘).
export async function syncImagesForStatus(postId: string, status: string): Promise<void> {
  const want: "public" | "private" = status === "public" ? "public" : "private";
  const { data } = await db().from("community_images").select("id, path, bucket").eq("post_id", postId);
  for (const img of data ?? []) {
    if (img.bucket === want) continue;
    if (await moveImage(img.path as string, img.bucket as "public" | "private", want)) {
      await db().from("community_images").update({ bucket: want }).eq("id", img.id);
    }
  }
}

export async function signedImageUrls(paths: { path: string; bucket: string }[], seconds = 600): Promise<string[]> {
  const out: string[] = [];
  for (const p of paths) {
    if (p.bucket === "public") { out.push(publicImageUrl(p.path)); continue; }
    const { data } = await db().storage.from(PRIVATE_BUCKET).createSignedUrl(p.path, seconds);
    if (data?.signedUrl) out.push(data.signedUrl);
  }
  return out;
}

// ───── 수 다시 세기(캐시 칸) ─────
export async function recountLikes(kind: "post" | "comment", id: string): Promise<number> {
  const a = db();
  const { count } = await a.from("community_likes").select("user_id", { count: "exact", head: true }).eq("target_kind", kind).eq("target_id", id);
  const n = count ?? 0;
  await a.from(kind === "post" ? "community_posts" : "community_comments").update({ like_count: n }).eq("id", id);
  if (kind === "post") await maybeCrown(id);
  return n;
}
export async function recountComments(postId: string): Promise<void> {
  const a = db();
  const { count } = await a.from("community_comments").select("id", { count: "exact", head: true }).eq("post_id", postId).eq("status", "public");
  await a.from("community_posts").update({ comment_count: count ?? 0 }).eq("id", postId);
  await maybeCrown(postId);
}

// #오늘의쏠톡 등극(대표님 12-02): 따봉(회원 + 지금까지의 운영 조절)과 지금 보이는 댓글이 둘 다 기준(rules.ts crownReached)을 넘으면 그 시각을 남긴다.
// 한 번 등극하면 그대로(댓글이 숨겨져도 내리지 않음). 예약해 둔 운영 글은 넣을 때 등극 시각을 미리 계산해 둔다.
// 운영진이 관리자 화면에서 직접 올리거나 내린 글(crown_locked)은 건드리지 않는다.
export async function maybeCrown(postId: string): Promise<void> {
  const a = db();
  const nowIso = new Date().toISOString();
  const { data: p } = await a.from("community_posts").select("crowned_at, crown_locked, like_count, is_notice, status").eq("id", postId).maybeSingle();
  if (!p || p.crown_locked || p.is_notice || p.status !== "public" || (p.crowned_at && p.crowned_at <= nowIso)) return;
  const [adj, cs] = await Promise.all([
    a.from("community_like_adjusts").select("delta").eq("target_kind", "post").eq("target_id", postId).lte("created_at", nowIso),
    a.from("community_comments").select("id", { count: "exact", head: true }).eq("post_id", postId).eq("status", "public").lte("created_at", nowIso),
  ]);
  const likes = (p.like_count as number) + (adj.data ?? []).reduce((t, x) => t + (x.delta as number), 0);
  if (crownReached({ likes, comments: cs.count ?? 0 })) await a.from("community_posts").update({ crowned_at: nowIso }).eq("id", postId).or(`crowned_at.is.null,crowned_at.gt.${nowIso}`);
}

// ───── 글쓰기 제한·연속 등록 ─────
export async function banOf(userId: string): Promise<{ until_at: string | null } | null> {
  const { data } = await db().from("community_bans").select("until_at").eq("user_id", userId).maybeSingle();
  return (data as { until_at: string | null } | null) ?? null;
}
export async function recentCount(table: "community_posts" | "community_comments", userId: string, windowMs: number): Promise<number> {
  const since = new Date(Date.now() - windowMs).toISOString();
  const { count } = await db().from(table).select("id", { count: "exact", head: true }).eq("author_id", userId).gte("created_at", since);
  return count ?? 0;
}

export const clientIp = (req: Request): string | null => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
