// AI 안전 분류 응답 읽기(순수 함수 — 시험 가능). 모양이 다르면 null.
export type SafetyAi = { crisis_level: "urgent" | "watch" | "none"; violence: boolean; fear: boolean };

export function parseSafetyAi(raw: string): SafetyAi | null {
  const m = String(raw || "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>;
    const lv = j.crisis_level;
    if (lv !== "urgent" && lv !== "watch" && lv !== "none") return null;
    return { crisis_level: lv, violence: j.violence === true, fear: j.fear === true };
  } catch {
    return null;
  }
}

// AI가 실패하면 더 조심스러운 쪽(2026-11-30 대표님): 결과는 그대로 내보내되 주의(watch, 10쪽 109 한 줄)로 올린다.
// 위기 화면까지 올리지는 않는다 — 위기 화면은 낱말 검사가 구체적 시기·장소를 찾았을 때 그대로 뜬다.
export const AI_FAILED: SafetyAi = { crisis_level: "watch", violence: false, fear: false };
