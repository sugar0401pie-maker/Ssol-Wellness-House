import "server-only";
import OpenAI from "openai";
import { recordUsage } from "./usage";

// 쏠마을용 AI 호출(문제 글 검사·주제/태그 추천·AI 댓글 초안). 모든 AI 호출은 lib/ai/ 안에서만 한다(CLAUDE.md 5장).
// 모델은 COMMUNITY_MODEL → CHAT_MODEL → 기본값. 사진은 비전 입력(서명된 임시 주소)으로 함께 보낸다.
const MODEL = process.env.COMMUNITY_MODEL || process.env.CHAT_MODEL || "gpt-5.6-luna";

export type CommunityFeature = "community_moderation" | "community_suggest" | "community_comments" | "community_comment_reply";

// JSON 하나를 돌려받는다. 실패·형식 오류면 null(부르는 쪽이 안전한 쪽으로 처리).
export async function communityJson<T>(p: {
  feature: CommunityFeature;
  system: string;
  user: string;
  imageUrls?: string[];
  maxOutputTokens?: number;
  timeoutMs?: number;
}): Promise<T | null> {
  try {
    const client = new OpenAI({ timeout: p.timeoutMs ?? 20000, maxRetries: 1 });
    const content: OpenAI.Responses.ResponseInputContent[] = [{ type: "input_text", text: p.user }];
    for (const url of p.imageUrls ?? []) content.push({ type: "input_image", image_url: url, detail: "low" });
    const response = await client.responses.create({
      model: MODEL,
      input: [
        { role: "system", content: p.system },
        { role: "user", content },
      ],
      max_output_tokens: p.maxOutputTokens ?? 1200,
      reasoning: { effort: "low" },
      text: { format: { type: "json_object" } },
    });
    recordUsage({
      feature: p.feature,
      model: MODEL,
      inputTokens: response.usage?.input_tokens ?? 0,
      outputTokens: response.usage?.output_tokens ?? 0,
      cachedInputTokens: response.usage?.input_tokens_details?.cached_tokens ?? 0,
    });
    const raw = (response.output_text ?? "").trim();
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (e) {
    console.error(`[community] AI 호출 실패(${p.feature}):`, e instanceof Error ? e.message : "unknown");
    return null;
  }
}
