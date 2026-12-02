// 쏠마을 분류 두 줄 — 기획서 v1.1.19 4.1·4.1.1. 한 글은 두 분류를 하나씩 가진다.
// 대표님 2026-12-01: 화면 이름을 바꿈 — 고민 주제(연애·직장…) = "말머리", 예전 말머리(사주·타로…) = "소주제". 코드·DB 이름(topic·head)은 그대로.
// 또 #연애시작·#연애중·#이별·재회는 화면에서 "#연애" 하나로 보이고, 안에서는 셋으로 따로 저장한다(DISPLAY_TOPICS).
// 고민 주제 ↔ 고민 마스터 v1.23 코드 대응표는 2차 AI(주제 미리 고르기·태그 추천)도 같은 표를 쓴다.

export type HeadKey = "saju" | "astro" | "tarot" | "dopamine" | "challenge" | "godsaeng";

// 대표님 12-02: #오늘의쏠톡은 고르는 소주제가 아니다 — 따봉 5개 이상 또는 댓글 10개 이상이면 시스템이 붙이는 표시(rules.ts crownReached).
export const HEADS: readonly { key: HeadKey; label: string }[] = [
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

// 화면에 보이는 말머리(고민 주제). "#연애"는 안에서 셋으로 나뉜다.
export const LOVE_TOPICS = ["love-start", "dating", "breakup"] as const;
export const DISPLAY_TOPICS: readonly { key: string; label: string; members: readonly string[] }[] = [
  { key: "love", label: "#연애", members: LOVE_TOPICS },
  ...TOPICS.filter((t) => !(LOVE_TOPICS as readonly string[]).includes(t.key)).map((t) => ({ key: t.key, label: t.label, members: [t.key] })),
];
// 목록 첫 화면에 늘 보이는 칩(대표님 12-02: 한 줄에 들어가게, #취업·시험 대신 #진로·꿈). 나머지는 "더보기".
export const FEATURED_TOPICS = ["love", "marriage", "work", "career"] as const;
export const FEATURED_HEADS = ["saju", "astro", "tarot"] as const;
export const isDisplayTopicKey = (v: unknown): boolean => DISPLAY_TOPICS.some((t) => t.key === v);
// 저장된 고민 주제 → 화면 말머리
export const displayTopicOf = (topic: string): string => ((LOVE_TOPICS as readonly string[]).includes(topic) ? "love" : topic);
export const displayTopicLabel = (topic: string): string => DISPLAY_TOPICS.find((t) => t.key === displayTopicOf(topic))?.label ?? "";
// 화면 말머리(여러 개) → 저장된 고민 주제 목록(필터용)
export const topicsForDisplay = (keys: readonly string[]): string[] => [...new Set(keys.flatMap((k) => DISPLAY_TOPICS.find((t) => t.key === k)?.members ?? []))];
// 글쓴이가 "#연애"를 골랐을 때 안에서 쓸 주제: AI가 고른 세부 고민 코드가 연애 쪽이면 그것, 아니면 연애중
export function resolveTopic(chosen: string, worryCode: string | null | undefined): string {
  if (chosen !== "love") return chosen;
  const byCode = topicForCode(worryCode);
  return byCode && (LOVE_TOPICS as readonly string[]).includes(byCode) ? byCode : "dating";
}
// 목록 주소의 여러 개 고르기(쉼표로 이음)
export const splitKeys = (raw: string | null | undefined, valid: (k: string) => boolean): string[] => [...new Set((raw ?? "").split(",").map((x) => x.trim()).filter(valid))];

// 세부 고민 코드(예: "RL-03", "ML-INLAW-2")의 앞부분으로 고민 주제를 찾는다. 모르면 null(글쓴이가 고름).
export function topicForCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const prefix = code.split("-")[0].toUpperCase();
  return TOPICS.find((t) => t.codes.includes(prefix))?.key ?? null;
}

// 목록·검색 결과의 분류 표시: [#말머리·#소주제] — 없는 쪽은 빼고, 둘 다 없으면 ""(공지)
export function postCategoryLabel(p: { topic: string | null; head: string | null }): string {
  const parts = [p.topic ? displayTopicLabel(p.topic) : "", HEADS.find((h) => h.key === p.head)?.label ?? ""].filter(Boolean);
  return parts.join("·");
}
