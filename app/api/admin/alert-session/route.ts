import { NextResponse } from "next/server";
import { auditOrBlock, clientIp, requireAdmin } from "@/lib/admin/server";
import { loadSessionChat } from "@/lib/admin/data";
import { alertSegments } from "@/lib/admin/alertContext";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "최근 경고 대화" 하나의 내용(경고 메시지 앞뒤, 대표님 2026-12-04). 안전 확인 목적의 열람이라 열람 기록을 먼저 남기고, 못 남기면 내주지 않는다.
export async function GET(req: Request) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.res;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  try {
    const { session, messages } = await loadSessionChat(id);
    if (!session) return NextResponse.json({ error: "대화를 찾지 못했어요." }, { status: 404 });
    const r = alertSegments(messages.map((m) => ({ role: m.role, route: m.route, reflection_signal_id: m.reflection_signal_id, explicit: m.explicit, content: m.content, created_at: m.created_at })));
    const blocked = await auditOrBlock(gate.admin, "view_alert_session", { targetUserId: session.user_id, ip: clientIp(req), detail: { sessionId: id, shown: r.segments.reduce((n, s) => n + s.items.length, 0), total: r.total } });
    if (blocked) return blocked;
    return NextResponse.json(
      { deleted: !!session.deleted_at, total: r.total, whole: r.whole, segments: r.segments.map((s) => ({ from: s.from, to: s.to, items: s.items.map((x) => ({ idx: x.idx, role: x.role, content: x.content, at: x.created_at, level: x.level })) })) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[admin/alert-session]", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ error: "대화를 불러오지 못했어요." }, { status: 500 });
  }
}
