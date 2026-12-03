import { NextResponse } from "next/server";
import { adminFail, adminSummary, requireAdmin } from "@/lib/admin/server";
import { isValidDay, kstToday } from "@/lib/admin/kstDay";
import { isTestSlug } from "@/lib/tests";

export const dynamic = "force-dynamic";

// 관리자: 그 날 기준 단계 표(방문 → 시작 → 결과 → 결제) + 최근 7일. test=all|total|love|career|money
export async function GET(req: Request) {
  try {
    await requireAdmin(req);
    const sp = new URL(req.url).searchParams;
    const q = sp.get("day");
    const t = sp.get("test") ?? "all";
    const day = isValidDay(q) ? q : kstToday();
    return NextResponse.json(await adminSummary(day, isTestSlug(t) ? t : "all"), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return adminFail(e);
  }
}
