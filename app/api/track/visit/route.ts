import { NextResponse, after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseVisit, visitRow } from "@/lib/analytics/payload";
import { isBotUa, kstDay } from "@/lib/analytics/source";

// 방문 한 번 기록(2026-12-04 대표님 — 관리자 화면의 방문자·유입 경로). 로그인 없이 부른다.
// 계정·IP는 저장하지 않는다(이 기기 무작위 번호 vid와 화면 경로, 처음 들어온 화면이면 유입 경로만). 로봇은 세지 않는다.
// 실패해도 화면에는 영향이 없게 늘 204로 답한다.
export const runtime = "nodejs";

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (isBotUa(ua) || req.headers.get("purpose") === "prefetch") return new NextResponse(null, { status: 204 });
  const v = parseVisit(await req.json().catch(() => null));
  if (!v) return new NextResponse(null, { status: 204 });
  const row = visitRow(v, ua, kstDay(new Date()));
  after(async () => {
    const { error } = await createAdminClient().from("site_visits").insert(row);
    if (error) console.error("[track/visit]", error.code ?? error.message);
  });
  return new NextResponse(null, { status: 204 });
}
