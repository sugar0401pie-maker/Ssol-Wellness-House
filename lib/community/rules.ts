// 쏠마을 규칙 — 순수 함수(시험: community.test.ts). 기획서 v1.1.19 4.2(따봉·신고), 4.4(글쓰기), 6.1·6.2(걸러내기).
import { isDisplayTopicKey, isHeadKey, isTopicKey, type HeadKey } from "./topics.ts";

export const TITLE_MAX = 50;
export const BODY_MAX = 5000;
export const COMMENT_MAX = 1000;
export const TAG_MAX = 10;
export const TAG_LEN_MAX = 20;
export const IMAGE_MAX = 5;

// 연속 등록 제한(대표님 11-30 확정): 글 10분에 3개, 댓글 1분에 5개
export const POST_RATE = { windowMs: 10 * 60_000, max: 3 };
export const COMMENT_RATE = { windowMs: 60_000, max: 5 };

export type Status = "public" | "held" | "hidden" | "deleted";
export type Level = "low" | "mid" | "high" | "crisis";

// 따봉 표시: 평소 = 회원 따봉 + 운영자 조절(0 아래로는 안 보임), 광고 캡처 모드 = 회원 따봉만(6.2, v1.1.19)
export function displayLikes(p: { real: number; adjust: number; captureMode: boolean }): number {
  return Math.max(0, p.captureMode ? p.real : p.real + p.adjust);
}

// 신고 뒤 상태: 불법촬영물·개인정보는 1회로 바로 보류, 그 밖은 누적 3회면 자동 숨김(4.2)
export type ReportReason = "slander" | "abuse" | "privacy" | "illegal_media" | "spam" | "other";
export const REPORT_LABELS: Record<ReportReason, string> = {
  slander: "특정 회원·서비스 비방",
  abuse: "욕설·비하·혐오",
  privacy: "개인정보 노출",
  illegal_media: "불법촬영물·음란물",
  spam: "광고·도배",
  other: "기타(직접 입력)",
};
export const REPORT_REASONS = Object.keys(REPORT_LABELS) as ReportReason[];
export const isReportReason = (v: unknown): v is ReportReason => typeof v === "string" && v in REPORT_LABELS;
export const AUTO_HIDE_REPORTS = 3;

export function statusAfterReport(p: { current: Status; reason: ReportReason; reportCount: number }): { status: Status; notify: boolean } {
  if (p.current !== "public") return { status: p.current, notify: false };
  if (p.reason === "illegal_media" || p.reason === "privacy") return { status: "held", notify: true };
  if (p.reportCount >= AUTO_HIDE_REPORTS) return { status: "hidden", notify: true };
  return { status: "public", notify: false };
}

// 걸러내기(AI 없음): 전화번호·계좌처럼 보이는 숫자 → 개인정보 의심(높음, 게재 보류).
// 계좌는 "숫자 묶음 3개 이상 + 숫자 합계 10자리 이상"만 — 날짜(2026-11-30)·시간 같은 일상 숫자가 걸리지 않게.
const PHONE = /(?<!\d)(01[016789]|02|0[3-6][1-5])[-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/;
const ACCOUNT = /(?<!\d)\d{2,6}(?:-\d{2,8}){2,4}(?!\d)/g;
export function looksLikeAccount(text: string): boolean {
  for (const m of text.match(ACCOUNT) ?? []) {
    if (m.replace(/-/g, "").length >= 10) return true;
  }
  return false;
}

export type Hit = { category: "contact"; level: "high" };

// 연락처·계좌 걸러내기(보류로). 금지어는 아래 findBannedWords가 따로 — 걸리면 아예 올리지 않는다.
export function screenText(text: string): Hit[] {
  const hits: Hit[] = [];
  if (PHONE.test(text) || looksLikeAccount(text)) hits.push({ category: "contact", level: "high" });
  return hits;
}

// 금지어(대표님 2026-12-02): 관리자가 정한 낱말이 있으면 글·댓글을 올리지 않고 걸린 낱말을 알려 준다.
// 띄어쓰기·특수문자를 지우고 비교한다 — "씨 발", "씨.발", "씨_발"도 걸린다. 글자(한글·자모·영문)와 숫자만 남긴다.
// 그만큼 낱말 사이 경계도 사라지므로, 일상 말과 겹치는 낱말(예: 보지 → "보지 마세요")은 금지어로 넣지 않는다.
export function squashForWords(s: string): string {
  return s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function findBannedWords(text: string, wordlist: readonly string[]): string[] {
  const t = squashForWords(text);
  const out: string[] = [];
  for (const w of wordlist) {
    const k = squashForWords(w ?? "");
    const label = (w ?? "").trim();
    if (k && t.includes(k) && !out.includes(label)) out.push(label);
  }
  return out;
}

export function bannedWordsMessage(words: readonly string[]): string {
  return `금지어(${words.slice(0, 5).map((w) => `‘${w}’`).join(", ")})가 있어서 올리실 수 없어요. 고쳐서 다시 올려 주세요.`;
}

// 처음 게재 상태: 높음이면 보류(글쓴이에겐 "검토 중"), 아니면 공개. 위기 표현은 게재를 막지 않는다(11_위기글처리).
export function initialStatus(levels: readonly Level[]): "public" | "held" {
  return levels.includes("high") ? "held" : "public";
}

// 태그: 앞의 #·공백을 떼고, 중복 빼고, 20자 안, 10개까지
export function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const t of raw) {
    if (typeof t !== "string") continue;
    const v = t.replace(/^#+/, "").replace(/[\s#]+/g, "").slice(0, TAG_LEN_MAX);
    if (v && !out.includes(v)) out.push(v);
    if (out.length >= TAG_MAX) break;
  }
  return out;
}

export type PostInput = { head: HeadKey; topic: string; title: string; body: string; tags: string[] };

// 글 입력 검사.
export function parsePostInput(raw: unknown, opts: { staff: boolean }): { ok: true; value: PostInput } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const head = r.head;
  // 화면 이름(12-01): topic = "말머리", head = "소주제"
  if (!isTopicKey(r.topic) && !isDisplayTopicKey(r.topic)) return { ok: false, error: "말머리를 골라 주세요." };
  if (!isHeadKey(head)) return { ok: false, error: "소주제를 골라 주세요." };
  const title = typeof r.title === "string" ? r.title.trim() : "";
  if (!title) return { ok: false, error: "제목을 적어 주세요." };
  if ([...title].length > TITLE_MAX) return { ok: false, error: `제목은 ${TITLE_MAX}자까지 적을 수 있어요.` };
  const body = typeof r.body === "string" ? r.body.replace(/\r\n/g, "\n").trim() : "";
  if (!body) return { ok: false, error: "내용을 적어 주세요." };
  if ([...body].length > BODY_MAX) return { ok: false, error: `내용은 ${BODY_MAX.toLocaleString("ko-KR")}자까지 적을 수 있어요.` };
  if (Array.isArray(r.tags) && r.tags.length > TAG_MAX) return { ok: false, error: `태그는 ${TAG_MAX}개까지 달 수 있어요.` };
  return { ok: true, value: { head, topic: r.topic as string, title, body, tags: normalizeTags(r.tags) } };
}

export function parseCommentBody(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const body = typeof raw === "string" ? raw.replace(/\r\n/g, "\n").trim() : "";
  if (!body) return { ok: false, error: "댓글을 적어 주세요." };
  if ([...body].length > COMMENT_MAX) return { ok: false, error: `댓글은 ${COMMENT_MAX.toLocaleString("ko-KR")}자까지 적을 수 있어요.` };
  return { ok: true, value: body };
}

// 글쓰기 제한(관리자): until 없으면 무기한
export const isBanned = (ban: { until_at: string | null } | null | undefined, now: Date): boolean => !!ban && (!ban.until_at || new Date(ban.until_at) > now);

// #오늘의쏠톡 등극: 따봉 11개 이상 그리고 댓글 11개 이상(첫 게시글 엑셀의 "따봉 10 초과 + 댓글 10 초과", 대표님 12-02 — 같은 날 처음 정한
// "따봉 5개 이상 또는 댓글 10개 이상"이 너무 쉽게 올라가서 바꿈). 운영진은 관리자 화면에서 직접 올리거나 내릴 수 있다(crown_locked). 회원에게 안내하지 않는다.
export const CROWN_LIKES = 11;
export const CROWN_COMMENTS = 11;
export const crownReached = (p: { likes: number; comments: number }): boolean => p.likes >= CROWN_LIKES && p.comments >= CROWN_COMMENTS;
// 목록 맨 위(공지 아래)에 먼저 보이는 #오늘의쏠톡 수
export const CROWN_SHOWN = 3;

// 따봉·댓글이 생긴 시각들로 등극 시각 계산 — 따봉이 기준 수가 된 때와 댓글이 기준 수가 된 때 중 늦은 쪽(둘 다 채워야 함). 안 되면 null.
// likeEvents: [시각, 더해진 수](운영 조절은 여러 개가 한 번에 더해질 수 있음), commentTimes: 댓글 시각.
export function crownTime(likeEvents: readonly (readonly [string, number])[], commentTimes: readonly string[]): string | null {
  const t = (x: string) => new Date(x).getTime();
  let byLikes: number | null = null;
  let sum = 0;
  for (const [at, d] of [...likeEvents].sort((a, b) => t(a[0]) - t(b[0]))) {
    sum += d;
    if (sum >= CROWN_LIKES) { byLikes = t(at); break; }
  }
  const cs = [...commentTimes].map(t).sort((a, b) => a - b);
  const byComments = cs.length >= CROWN_COMMENTS ? cs[CROWN_COMMENTS - 1] : null;
  if (byLikes === null || byComments === null) return null;
  return new Date(Math.max(byLikes, byComments)).toISOString();
}

// 고정: 이 시각까지 맨 위
export const isPinned = (pinnedUntil: string | null | undefined, now: Date): boolean => !!pinnedUntil && new Date(pinnedUntil) > now;

// 오늘(KST)이 끝나는 시각 — "오늘 하루 고정"
export function endOfKstDay(now: Date): string {
  const k = new Date(now.getTime() + 9 * 3600_000);
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1) - 9 * 3600_000).toISOString();
}

// 날짜 표시(KST) YYYY.MM.DD
export function kstDate(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 9 * 3600_000);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
}

// 목록 기간 필터: today / 7d / 30d / 직접(from~to, KST 날짜)
export type Period = { from: string | null; to: string | null };
export function periodRange(p: { range?: string | null; from?: string | null; to?: string | null }, now: Date): Period {
  const kstMidnight = (d: Date) => {
    const k = new Date(d.getTime() + 9 * 3600_000);
    return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) - 9 * 3600_000);
  };
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  if (p.range === "today") return { from: kstMidnight(now).toISOString(), to: null };
  if (p.range === "7d") return { from: new Date(kstMidnight(now).getTime() - 6 * 86400_000).toISOString(), to: null };
  if (p.range === "30d") return { from: new Date(kstMidnight(now).getTime() - 29 * 86400_000).toISOString(), to: null };
  if (p.range === "custom") {
    const from = p.from && DAY.test(p.from) ? new Date(`${p.from}T00:00:00+09:00`).toISOString() : null;
    const to = p.to && DAY.test(p.to) ? new Date(new Date(`${p.to}T00:00:00+09:00`).getTime() + 86400_000).toISOString() : null;
    return { from, to };
  }
  return { from: null, to: null };
}

export const PAGE_SIZES = [10, 15, 20] as const;
export const pageSize = (v: unknown): number => ((PAGE_SIZES as readonly number[]).includes(Number(v)) ? Number(v) : 10);
export const pageNo = (v: unknown): number => Math.max(1, Math.min(10_000, Math.floor(Number(v)) || 1));
