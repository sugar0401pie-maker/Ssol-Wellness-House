// 쏠마을 분류 두 줄 — 기획서 v1.1.19 4.1·4.1.1. 한 글은 말머리 1개 + 고민 주제 1개를 함께 가진다.
// 고민 주제 ↔ 고민 마스터 v1.23 코드 대응표는 2차 AI(주제 미리 고르기·태그 추천)도 같은 표를 쓴다.

export type HeadKey = "today" | "saju" | "astro" | "tarot" | "dopamine" | "challenge" | "godsaeng";

export const HEADS: readonly { key: HeadKey; label: string; staffOnly?: boolean }[] = [
  { key: "today", label: "#오늘의쏠톡", staffOnly: true },
  { key: "saju", label: "#사주" },
  { key: "astro", label: "#별자리" },
  { key: "tarot", label: "#타로" },
  { key: "dopamine", label: "#도파민" },
  { key: "challenge", label: "#작심삼일챌린지" },
  { key: "godsaeng", label: "#갓생" },
];

export const TOPICS: readonly { key: string; label: string; codes: readonly string[]; moneyOnlyEmpathy?: boolean }[] = [
  { key: "love-start", label: "#연애시작", codes: ["CR", "LV"] },
  { key: "dating", label: "#연애중", codes: ["RL"] },
  { key: "breakup", label: "#이별·재회", codes: ["EX"] },
  { key: "marriage", label: "#결혼", codes: ["MR", "ML"] },
  { key: "work", label: "#직장", codes: ["WK"] },
  { key: "job-exam", label: "#취업·시험", codes: ["JB", "EX2", "ED"] },
  { key: "career", label: "#진로·꿈", codes: ["PT"] },
  { key: "business", label: "#사업·부업", codes: ["SB"] },
  { key: "money-home", label: "#돈·집", codes: ["MN", "LF"], moneyOnlyEmpathy: true }, // 6.3: 돈 고민 글엔 AI 공감 댓글만
  { key: "people", label: "#인간관계", codes: ["PR"] },
  { key: "family", label: "#가족", codes: ["FM"] },
  { key: "me", label: "#나·마음", codes: ["SF"] },
  { key: "future", label: "#앞날·운", codes: ["UF"] },
  { key: "daily", label: "#일상", codes: ["ET", "HL", "LG"] },
];

export const isHeadKey = (v: unknown): v is HeadKey => HEADS.some((h) => h.key === v);
export const isTopicKey = (v: unknown): boolean => TOPICS.some((t) => t.key === v);

// 세부 고민 코드(예: "RL-03", "ML-INLAW-2")의 앞부분으로 고민 주제를 찾는다. 모르면 null(글쓴이가 고름).
export function topicForCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const prefix = code.split("-")[0].toUpperCase();
  return TOPICS.find((t) => t.codes.includes(prefix))?.key ?? null;
}
