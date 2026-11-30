import "server-only";
import { SAFETY_SYSTEM } from "./safetyPrompt";
import { parseSafetyAi, type SafetyAi } from "./safetyAiParse";

// 고민 글 AI 안전 분류(2026-11-30 대표님: 낱말 검사와 AI 분류를 함께 보고 더 조심스러운 쪽을 따른다).
// 낱말 검사(엔진 safety.mjs)와 합치는 일은 엔진 safetyCheck(text, ai)가 한다(높은 쪽).
// 고민 글은 로그에 남기지 않는다. OpenAI 키는 서버에서만 읽는다.
// 돌려주는 값: 분류 결과 / "failed"(호출·해석 실패) / "off"(키가 없어 AI를 쓰지 않음).
const MODEL = process.env.SAJU_AI_MODEL || "gpt-5.6-luna";
const TIMEOUT_MS = 10000;

export async function classifySafety(text: string): Promise<SafetyAi | "failed" | "off"> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    console.warn("[saju-safety] OPENAI_API_KEY가 없어 AI 안전 분류를 건너뜀(낱말 검사만)");
    return "off";
  }
  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        instructions: SAFETY_SYSTEM,
        input: `고민 글(안전 단계를 JSON으로):\n${text}`,
        max_output_tokens: 600,
        text: { format: { type: "json_object" } },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[saju-safety] AI 안전 분류 실패 HTTP ${res.status}`);
      return "failed";
    }
    const j = (await res.json()) as { output_text?: string; output?: { content?: { type?: string; text?: string }[] }[] };
    const out = j.output_text ?? (j.output ?? []).flatMap((o) => o.content ?? []).filter((c) => c.type === "output_text").map((c) => c.text ?? "").join("");
    const parsed = parseSafetyAi(out);
    if (!parsed) console.warn("[saju-safety] AI 안전 분류 응답을 읽지 못함");
    return parsed ?? "failed";
  } catch (e) {
    console.warn("[saju-safety] AI 안전 분류 오류:", e instanceof Error ? e.name : "unknown");
    return "failed";
  }
}
