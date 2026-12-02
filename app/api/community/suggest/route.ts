import { withUsageScope } from "@/lib/ai/usage";
import { fail, json, requireMember } from "@/lib/community/http";
import { suggestTopicTags } from "@/lib/community/ai";

// 글쓰기 화면: 제목·본문을 보고 고민 주제를 미리 고르고 태그를 최대 10개 추천한다(글쓴이가 바꿀 수 있음). 실패하면 빈 추천.
export const runtime = "nodejs";

export async function POST(req: Request) {
  return withUsageScope("community_suggest", async () => {
    const m = await requireMember(req);
    if (!m.ok) return m.res;
    const b = (await req.json().catch(() => null)) as { title?: unknown; body?: unknown } | null;
    const title = typeof b?.title === "string" ? b.title.slice(0, 50) : "";
    const body = typeof b?.body === "string" ? b.body.slice(0, 3000) : "";
    if ([...body.trim()].length < 10) return fail("내용을 조금 더 적어 주세요.", 400);
    const r = await suggestTopicTags({ title, body });
    return json(r ?? { topic: null, tags: [] });
  });
}
