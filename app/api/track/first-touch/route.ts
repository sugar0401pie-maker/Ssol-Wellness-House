import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserIdFromAuthHeader } from "@/lib/supabase/auth";
import { classifySource, pageGroup, isTrackedPath } from "@/lib/analytics/source";

// 가입 경로(2026-12-04 대표님): 로그인한 계정에 "이 기기에서 처음 들어온 화면과 경로"를 한 번만 적는다.
// 이미 있으면 덮지 않는다. 화면이 보낸 값은 모양만 확인하고, 경로 분류는 서버가 한다.
export const runtime = "nodejs";

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export async function POST(req: Request) {
  const userId = await getUserIdFromAuthHeader(req.headers.get("authorization"));
  if (!userId) return NextResponse.json({ ok: false }, { status: 401 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const path = typeof b?.path === "string" ? b.path.split(/[?#]/)[0].slice(0, 200) : "";
  if (!b || !isTrackedPath(path)) return NextResponse.json({ ok: false }, { status: 400 });
  const at = typeof b.at === "string" && !Number.isNaN(Date.parse(b.at)) ? new Date(b.at).toISOString() : null;
  const clid = b.clid === "google" || b.clid === "meta" || b.clid === "x" ? b.clid : null;
  const src = classifySource({ referrer: str(b.ref, 500), utmSource: str(b.utmSource, 60), utmMedium: str(b.utmMedium, 60), clid, ua: str(b.ua, 400) ?? req.headers.get("user-agent") });
  const { error } = await createAdminClient()
    .from("user_first_touch")
    .upsert(
      { user_id: userId, first_seen_at: at, landing_path: path, page_group: pageGroup(path), src_kind: src.kind, src_label: src.label, src_host: src.host, utm_campaign: str(b.utmCampaign, 80) },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (error) {
    console.error("[track/first-touch]", error.code ?? error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
