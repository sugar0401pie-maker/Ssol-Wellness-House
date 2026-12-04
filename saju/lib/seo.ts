import type { TestSlug } from "./tests";

// 검색 결과·링크 미리보기 제목과 설명(대표님 2026-12-04 지정 문구). 한 곳에서 관리한다.
export const SEO_DESCRIPTION =
  "지금 고민을 적으면, 그 뒤에 있는 마음을 먼저 읽고 사주로 2027년을 풀어 드려요. 연애·일·돈이 풀리는 달까지 한 번에.";

const WORD: Record<TestSlug, string> = { total: "종합사주", love: "연애운", career: "직장운", money: "재물운" };

// 연애운·직장운·재물운은 앞에 대표 고민을 붙인다(대표님 2026-12-04). 종합사주는 그대로.
const LEAD: Partial<Record<TestSlug, string>> = {
  love: "그 사람 마음이 궁금하다면?",
  career: "이직할지 고민이라면?",
  money: "돈이 언제 모일지 궁금하다면?",
};

export function seoTitle(slug: TestSlug): string {
  const base = `심리 전문가가 풀어주는 2027 ${WORD[slug]} 신년 운세 - 쏠 사주 하우스`; // 대표님 2026-12-04
  return LEAD[slug] ? `${LEAD[slug]} ${base}` : base;
}
