import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/server";
import { listAuthUsers } from "@/lib/admin/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { kstDay } from "@/lib/analytics/source";
import { lastDays, summarizeTraffic, type TouchRow, type VisitRow } from "@/lib/analytics/summary";

// 관리자 화면 "방문·유입"(2026-12-04 대표님). 숫자만 돌려준다(누가 봤는지는 원래 저장하지 않음).
export const runtime = "nodejs";
export const maxDuration = 60;

// 1,000행 넘게 나눠 읽기(서버 한 번에 1,000행 상한)
async function pageAll<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

export async function GET(req: Request) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.res;
  const asked = Number(new URL(req.url).searchParams.get("days"));
  const n = [7, 30, 90].includes(asked) ? asked : 30;
  try {
    const db = createAdminClient();
    const days = lastDays(kstDay(new Date()), n);
    const since = days[0];
    const sinceIso = `${since}T00:00:00+09:00`;
    const [visits, touches, users, profiles] = await Promise.all([
      pageAll<VisitRow>((a, b) => db.from("site_visits").select("day, vid, page_group, entry, src_label, src_kind, logged_in").gte("day", since).order("id").range(a, b)),
      pageAll<TouchRow & { created_at: string }>((a, b) => db.from("user_first_touch").select("user_id, page_group, src_label, src_kind, created_at").order("user_id").range(a, b)),
      listAuthUsers(),
      pageAll<{ user_id: string; terms_agreed_at: string | null }>((a, b) => db.from("profiles").select("user_id, terms_agreed_at").order("user_id").range(a, b)),
    ]);
    // 쏘웰라 시작 = 대시보드의 "쏘웰라 가입자"와 같은 기준(약관 동의 기록)
    const started = new Set(profiles.filter((p) => p.terms_agreed_at).map((p) => p.user_id));
    const sinceMs = Date.parse(sinceIso);
    const newAccounts = users
      .filter((u) => !u.anonymous && Date.parse(u.createdAt) >= sinceMs)
      .map((u) => ({ id: u.id, createdAt: u.createdAt, ssowella: started.has(u.id) }));
    const t = summarizeTraffic({ visits, touches, newAccounts, days });
    return NextResponse.json({ days: n, since, ...t, asOf: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[admin/traffic]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "방문·유입을 불러오지 못했어요. (DB 표가 아직 없으면 마이그레이션을 먼저 실행해 주세요)" }, { status: 500 });
  }
}
