// 쏘웰라 AI 댓글 규칙 — 순수 함수(시험: community.test.ts). 기획서 6.3 + 톤 가이드(패키지 08).
// 어떤 글에 몇 개를, 어떤 역할로 달지 정하고(planRoles), AI가 쓴 문장이 금지 규칙을 어기면 버린다(cleanAiComment).
import { checkOutput, FOREIGN_SCRIPT } from "../safety/outputCheck.ts";
import { TOPICS } from "./topics.ts";

export type Role = "empathy" | "root" | "perspective" | "reading" | "suggestion";
export const ROLE_LABELS: Record<Role, string> = {
  empathy: "공감",
  root: "기저 생각",
  perspective: "관점 전환",
  reading: "해석 보충",
  suggestion: "웰니스 제안·질문",
};
export const isRole = (v: unknown): v is Role => typeof v === "string" && v in ROLE_LABELS;

// AI 검사가 붙이는 분류 이름(moderation). 댓글을 달지 않을지 정하는 데 쓴다.
export type ModCategory = "slander" | "hate" | "privacy" | "sexual" | "spam" | "expert" | "diet" | "crisis" | "none";

export type RolePlan = { skip: true; reason: string } | { skip: false; roles: Role[] };

export function planRoles(p: {
  head: string;
  topic: string;
  bodyLength: number;
  safetyFlag: string | null;
  categories: readonly ModCategory[];
  hasReadingMaterial: boolean; // #사주·#별자리·#타로 글에 글쓴이가 결과 문장이나 사진을 올렸는지
}): RolePlan {
  if (p.safetyFlag === "crisis" || p.categories.includes("crisis")) return { skip: true, reason: "위기 표현 — AI 댓글 없음, 쓴 사람에게만 도움 안내" };
  if (p.head === "today") return { skip: true, reason: "오늘의 쏠톡 — 운영진 시딩 댓글로 충분" };
  if (p.categories.some((c) => c === "hate" || c === "slander" || c === "sexual" || c === "spam")) return { skip: true, reason: "비하·혐오·비방·광고 의심 — 탐지로 넘김" };
  if (p.categories.includes("diet")) return { skip: true, reason: "식사·체중 주제 — AI 댓글 없음" };
  if (TOPICS.find((t) => t.key === p.topic)?.moneyOnlyEmpathy) return { skip: false, roles: ["empathy"] }; // 돈 고민은 공감만(11/30 확정)
  if (p.categories.includes("expert")) return { skip: false, roles: ["empathy", "suggestion"] }; // 건강·법률: 공감 + 전문가 안내까지
  const roles: Role[] = ["empathy", "root", "perspective"];
  const reading = (p.head === "saju" || p.head === "astro" || p.head === "tarot") && p.hasReadingMaterial;
  if (p.bodyLength >= 200) {
    if (reading) roles.push("reading");
    roles.push("suggestion");
  } else if (reading) {
    roles.push("reading");
  }
  return { skip: false, roles: roles.slice(0, 5) };
}

// 금지: 지어낸 숫자, 경험담 지어내기(사람인 척), 광고(카드 뽑기·990원), 진단·약·보장(채팅 출력 검사 재사용), 한자, 너무 긴 글.
const FAKE_NUMBER = /\d+\s*(명|%|퍼센트|번|회|년|개월|주|일째|살)/;
const FAKE_EXPERIENCE = /(나도|저도|내가|제가)[^.!?\n]{0,12}(그랬|겪었|해\s*봤|해봤|했었|있었|당했)/;
const AD = /(카드\s*뽑|990|구매|결제|이용권|프로\s*가입)/;
const DECIDE = /(당장\s*)?(헤어져|이혼해|퇴사해|그만둬|관둬)(\.|!|$|\s)/;
export const AI_COMMENT_MAX = 120;

export function cleanAiComment(text: unknown): string | null {
  if (typeof text !== "string") return null;
  let t = text.replace(/\s+/g, " ").trim();
  // 문장 전체를 감싼 따옴표만 뗀다(인용한 결과 문장의 따옴표는 남김)
  if (/^["「].*["」]$/.test(t)) t = t.slice(1, -1).trim();
  if (!t || [...t].length > AI_COMMENT_MAX) return null;
  if (FAKE_NUMBER.test(t) || FAKE_EXPERIENCE.test(t) || AD.test(t) || DECIDE.test(t)) return null;
  if (t.match(FOREIGN_SCRIPT)) return null;
  if (!checkOutput(t, { usedClinicalChunk: false }).ok) return null;
  if (/[*#`]/.test(t)) return null; // 마크다운 기호
  return t;
}

// AI 댓글 시간차(기획서 6.3 타이밍, 대표님 12-01): 한 글에 처음 두 개는 바로, 그다음부터는 앞 댓글보다 5~20분씩 늦게 —
// 승인을 한꺼번에 눌러도 여러 사람이 동시에 단 것처럼 보이지 않게. 예약 게시와 같은 방식(게시 시각 전에는 안 보임).
export function aiCommentPublishAt(p: { existing: number; latestMs: number | null; nowMs: number; rand?: () => number }): number {
  if (p.existing < 2) return p.nowMs;
  const r = (p.rand ?? Math.random)();
  return Math.max(p.nowMs, p.latestMs ?? p.nowMs) + Math.round((5 + r * 15) * 60_000);
}
