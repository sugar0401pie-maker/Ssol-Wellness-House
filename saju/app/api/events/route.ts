import { eventRow, saveEvent, userOf } from "@/lib/events/store";

// 이벤트 기록 받기(개발 요청서 ②, lib/events/track.ts가 보냄). 누구나 부를 수 있는 기록이라 '대략의 숫자'로 본다.
// 본문이 크거나 모양이 틀리면 버린다. 실패해도 화면에는 영향 없음(항상 204).
const MAX_BODY = 4000;

export async function POST(req: Request) {
  const text = await req.text().catch(() => "");
  if (text && text.length <= MAX_BODY) {
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    const row = eventRow(body, body ? await userOf(req) : null);
    if (row) await saveEvent(row);
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
