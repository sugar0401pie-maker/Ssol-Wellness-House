// 위기 안내 화면(/safety) 연락처 — 대표님 문구 그대로, 상황별 묶음(2026-11-30, 쏠 타로 2026-11-19와 같음).
// 마들랜 링크는 쏠 타로·쏘웰라와 같은 카카오톡 채널 주소.
export type SafetyContact = { name: string; action: string; href: string; note?: string };
export const SAFETY_GROUPS: { title: string; items: SafetyContact[] }[] = [
  {
    title: "마음이 너무 힘들 때",
    items: [
      { name: "마들랜(카카오톡 채널)", action: "카카오톡으로 열기", href: "https://pf.kakao.com/_DAxbYG", note: "카카오톡으로 글로 이야기할 수 있어요" },
      { name: "자살예방상담전화", action: "☎ 109", href: "tel:109", note: "24시간 · 전화나 문자로 바로 이야기할 수 있어요" },
      { name: "정신건강위기상담전화", action: "☎ 1577-0199", href: "tel:15770199", note: "24시간 · 가까운 정신건강복지센터로 이어 줘요" },
    ],
  },
  {
    title: "폭력·통제가 걱정될 때",
    items: [{ name: "여성긴급전화", action: "☎ 1366", href: "tel:1366", note: "24시간 · 폭력·스토킹·통제 상담, 머물 곳 안내" }],
  },
  {
    title: "지금 위험할 때",
    items: [
      { name: "경찰", action: "☎ 112", href: "tel:112", note: "24시간 · 지금 다칠 수 있는 상황이면 바로" },
      { name: "응급", action: "☎ 119", href: "tel:119", note: "24시간 · 몸이 위급할 때" },
    ],
  },
];
