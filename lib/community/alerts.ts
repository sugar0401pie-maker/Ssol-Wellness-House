// 운영진 알림 문구 — 순수 함수(시험 있음). 기획서 6.1: 회원 정보·본문은 슬랙·메일에 넣지 않고 관리자 화면 링크·사유·위험도만.
import type { Level } from "./rules.ts";

export const LEVEL_LABEL: Record<Level, string> = { low: "낮음", mid: "중간", high: "높음", crisis: "위기 표현" };
export const CATEGORY_LABEL: Record<string, string> = {
  contact: "연락처·계좌(개인정보 의심)",
  wordlist: "금지어",
  crisis: "위기 표현",
  slander: "비방·명예훼손",
  hate: "욕설·비하·혐오",
  privacy: "개인정보 노출",
  sexual: "불법촬영물·음란물 의심",
  spam: "광고·도배",
  expert: "진단·치료·투자·법률 조언성",
  diet: "식사·체중",
  report_auto: "신고 누적 자동 숨김",
  report_hold: "신고로 게재 보류",
  report: "신고 접수",
  ai_failed: "AI 검사 실패(사람 확인 필요)",
};

// 즉시 보낼지: 높음·위기·신고 처리 → 슬랙+메일, 중간 → 슬랙만, 낮음 → 하루 요약 메일
export function alertChannels(level: Level, category: string): { slack: boolean; email: boolean } {
  if (level === "high" || level === "crisis" || category === "report_auto" || category === "report_hold") return { slack: true, email: true };
  if (level === "mid") return { slack: true, email: false };
  return { slack: false, email: false };
}

export function alertText(p: { level: Level; category: string; targetKind: "post" | "comment" | "image"; status: string; link: string }): string {
  const what = p.targetKind === "post" ? "글" : p.targetKind === "comment" ? "댓글" : "사진";
  const status = p.status === "held" ? "게재 보류" : p.status === "hidden" ? "숨김" : p.status === "deleted" ? "삭제" : "게재 중";
  return `[쏠마을] ${LEVEL_LABEL[p.level]} · ${CATEGORY_LABEL[p.category] ?? p.category}\n${what} · 지금 상태: ${status}\n확인: ${p.link}`;
}

export function digestText(items: { level: Level; category: string; count: number }[], link: string): string {
  const lines = items.map((i) => `· ${LEVEL_LABEL[i.level]} · ${CATEGORY_LABEL[i.category] ?? i.category}: ${i.count}건`);
  return `[쏠마을] 어제 탐지 요약\n${lines.join("\n") || "· 없음"}\n확인: ${link}`;
}
