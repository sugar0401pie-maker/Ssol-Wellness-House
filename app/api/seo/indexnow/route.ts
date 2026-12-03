import { NextResponse } from "next/server";
import { runIndexNow } from "@/lib/seo/indexnowRun";

// IndexNow 한 바퀴를 돌린다(배포 직후·10분마다 GitHub Actions가 부름). 로그인이 필요 없다 —
// 하는 일은 "바뀐 공개 주소만 검색엔진에 알리기"뿐이고, 2분 안에 다시 부르면 아무것도 안 한다(lib/seo/indexnowRun.ts).
// 응답에는 호스트별 보낸 개수와 응답 코드만 담는다.
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST() {
  try {
    const r = await runIndexNow();
    return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn("[indexnow] 실패:", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
