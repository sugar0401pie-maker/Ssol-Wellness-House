import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TestSlug } from "./tests";
import type { Utm } from "./admin/utm";

// 관리자 화면 숫자(대표님 2026-12-03, 표 saju_daily_counts · saju_utm_counts — supabase/saju_admin.sql).
// 숫자만 1 올린다 — 사람·고민·생년월일 정보는 넘기지 않는다. 결과·결제 숫자는 saju_results에서 바로 세므로 여기서 세지 않는다.
// 집계는 부가 기능이라 실패해도(표 없음·오류) 테스트 흐름을 막지 않고 경고만 남긴다.
export type CountMetric = "visit" | "started" | "safety";

let sb: SupabaseClient | null | undefined;
function db(): SupabaseClient | null {
  if (sb !== undefined) return sb;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  sb = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return sb;
}

export async function countEvent(test: TestSlug, metric: CountMetric): Promise<void> {
  const c = db();
  if (!c) return;
  try {
    const { error } = await c.rpc("saju_count_inc", { p_test: test, p_metric: metric });
    if (error) console.warn("[saju] 집계 실패:", metric, error.code ?? error.message);
  } catch (e) {
    console.warn("[saju] 집계 실패:", metric, e instanceof Error ? e.message : "unknown");
  }
}

/** 광고 주소(utm_source 있음)로 온 방문·시작. utm이 없으면 세지 않는다. */
export async function countUtm(test: TestSlug, utm: Utm | null, metric: "visit" | "started"): Promise<void> {
  const c = db();
  if (!c || !utm?.source) return;
  try {
    const { error } = await c.rpc("saju_utm_inc", { p_test: test, p_source: utm.source, p_campaign: utm.campaign, p_content: utm.content, p_metric: metric });
    if (error) console.warn("[saju] 광고 소재 집계 실패:", metric, error.code ?? error.message);
  } catch (e) {
    console.warn("[saju] 광고 소재 집계 실패:", metric, e instanceof Error ? e.message : "unknown");
  }
}
