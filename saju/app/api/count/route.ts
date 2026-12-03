import { countEvent, countUtm } from "@/lib/counters";
import { isTestSlug } from "@/lib/tests";
import { sanitizeUtm } from "@/lib/admin/utm";

// 첫 화면 방문(visit) · 테스트 시작(started) 숫자(대표님 2026-12-03, 관리자 화면). 브라우저가 탭마다·테스트마다 한 번만 부른다(lib/admin/ping.ts).
// 누구나 부를 수 있는 숫자라 정확한 순방문자 수가 아니라 '대략의 숫자'로 본다. 실패해도 화면에는 영향 없음.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { test?: unknown; metric?: unknown; utm?: unknown } | null;
  const test = String(body?.test ?? "");
  const metric = body?.metric === "visit" || body?.metric === "started" ? body.metric : null;
  if (isTestSlug(test) && metric) {
    await Promise.all([countEvent(test, metric), countUtm(test, sanitizeUtm(body?.utm), metric)]);
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
