// 용어 상자(대표님 2026-12-04): 결과 쪽마다 그 쪽에 실제로 나온 용어만 맨 아래 접힌 상자로 풀어 준다.
// 순수 함수 — 그 쪽의 글자(text)와 엔진 데이터(saju_terms.json 뜻 · sal_meaning.json 살 뜻 · ui_copy.glossary 공통 줄)를 받아 줄 목록을 만든다.
// 시험: lib/glossary.test.ts

export type TermDef = { key: string; note: string };
export type SalDef = { 살: string; 쉬운_이름: string; 요즘_해석?: string };

const salKo = (n: string) => (/살$|귀인$/.test(n) || n === "정록" ? n : n + "살");

// 자리 설명 — 월주·일주(대표님 2026-12-04: 월주에 글자가 있으면 겉으로, 일주에 있으면 속으로 드러난다)
const PILLAR_LINE: [RegExp, string][] = [
  [/월주/, "월주(태어난 달의 두 글자): 이 자리에 있는 글자는 겉으로 드러나요. 사람을 대할 때나 일할 때 바깥에서 보이는 모습이에요."],
  [/일주/, "일주(태어난 날의 두 글자): 이 자리에 있는 글자는 속으로 드러나요. 혼자 정할 때나 가까운 사람 앞에서 나오는 모습이에요."],
  [/연주/, "연주(태어난 해의 두 글자): 바깥 환경과 첫인상에서 드러나는 자리예요."],
  [/시주/, "시주(태어난 시의 두 글자): 앞날과 내가 만들어 내는 결과물에서 드러나는 자리예요."],
];

// 십성 · 기운 이름. 다른 낱말 속에 섞여 잘못 잡히지 않게 낱말마다 규칙을 둔다.
const TERM_RX: Record<string, RegExp> = {
  비견: /비견/,
  겁재: /겁재/,
  식신: /식신/,
  상관: /상관(?! ?없)/,
  편재: /편재/,
  정재: /정재/,
  편관: /편관/,
  정관: /정관/,
  편인: /편인/,
  정인: /정인/,
  비겁: /비겁/,
  식상: /식상/,
  재성: /재성/,
  관성: /관성/,
  인성: /\(인성\)|인성\)/,
  용신: /용신/,
  희신: /희신/,
  한신: /한신/,
  구신: /구신/,
  기신: /기신/,
  대운: /대운/,
  신강: /\(신강\)/,
  "약간 신강": /약간 신강/,
  중화: /\(중화\)/,
  "약간 신약": /약간 신약/,
  신약: /\(신약\)/,
};

// 살 이름은 '○○살' 또는 '(○○)'로 나온 것만 잡는다(예: '장성'이 '확장성' 속에서 잡히지 않게). 귀인 · 정록 · 귀문관 · 원진은 이름 그대로.
const SAL_RX = (s: string) =>
  /귀인$|^정록$|^귀문관$|^원진$|살$/.test(s) ? new RegExp(s) : new RegExp(`${s}(살|\\))`);

/** 그 쪽 글자에 나온 용어 → 상자에 넣을 줄(나온 순서가 아니라 자리 → 기운 이름 → 살 → 공통 줄 순서). */
export function glossaryLines(text: string, terms: TermDef[], sals: SalDef[], common: string[] = []): string[] {
  const t = String(text ?? "");
  if (!t.trim()) return [];
  const out: string[] = [];
  for (const [rx, line] of PILLAR_LINE) if (rx.test(t)) out.push(line);
  const byKey = new Map(terms.map((x) => [x.key, x.note]));
  for (const [k, rx] of Object.entries(TERM_RX)) {
    const note = byKey.get(k);
    if (note && rx.test(t)) out.push(`${k}: ${note}`);
  }
  for (const s of sals) {
    if (!SAL_RX(s.살).test(t)) continue;
    const meaning = [s.쉬운_이름, s.요즘_해석].filter(Boolean).join(" — ");
    out.push(`${salKo(s.살)}: ${meaning}`);
  }
  // 예전부터 있던 공통 줄(ui_copy.glossary.lines)은 그 말이 이 쪽에 나올 때만
  for (const line of common) {
    const head = line.split(/[:(]/)[0];
    // 용신 · 구신 줄은 위에서 낱말마다 따로 풀므로 넣지 않는다. '충'은 '충분히'와 섞이지 않게 자리 글자와 함께 나온 것만.
    const keys = /강함/.test(head) ? [/\(강함\)/] : /충/.test(head) ? [/[연월일시]지 ?충|충\(|충이|충하/] : /절기|달은/.test(line) ? [/(좋은|조심할|무난한) 달/] : [];
    if (keys.some((rx) => rx.test(t))) out.push(line);
  }
  return [...new Set(out)];
}
