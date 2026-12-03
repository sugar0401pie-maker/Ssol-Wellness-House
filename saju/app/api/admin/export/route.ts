import { adminEventsExport, adminExport, adminFail, adminUtmExport, requireAdmin } from "@/lib/admin/server";
import { isValidDay, kstToday } from "@/lib/admin/kstDay";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// 관리자: 참가자 데이터 엑셀(.xlsx). range=day(그 날 하루) | until(처음부터 그 날까지) | paid(그 날까지 결제분) | utm(그 날까지 광고 소재별 집계) | events(그 날까지 방문별 기록)
export async function GET(req: Request) {
  try {
    const admin = await requireAdmin(req);
    const sp = new URL(req.url).searchParams;
    const day = isValidDay(sp.get("day")) ? (sp.get("day") as string) : kstToday();
    const r = sp.get("range");
    const range = r === "until" ? "until" : r === "paid" ? "paid" : r === "utm" ? "utm" : r === "events" ? "events" : "day";
    const file = range === "utm" ? await adminUtmExport(day, admin) : range === "events" ? await adminEventsExport(day, admin) : await adminExport(day, range, admin);
    return new Response(file as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${exportName(range, day)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return adminFail(e);
  }
}

function exportName(range: string, day: string): string {
  return `ssol-saju_${range === "day" ? day : range === "until" ? `until_${day}` : `${range}_until_${day}`}.xlsx`;
}
