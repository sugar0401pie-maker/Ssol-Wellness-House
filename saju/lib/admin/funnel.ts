// 관리자 화면의 단계별 표(대표님 2026-12-03, 쏠 타로 하우스 관리자와 같은 모양): 방문 → 테스트 시작 → 결과까지 → 결제.
// 방문·시작·안전 안내는 saju_daily_counts(날짜 × 테스트별 숫자만), 결과·결제는 saju_results에서 바로 센다(resultCounts).
// 전환율 = 바로 앞 단계 대비 %. 앞 단계 숫자가 0이면 전환율은 없음(null). 순수 함수 — 시험: admin.test.ts
import { slugOf, type TestSlug } from "../tests.ts";
import { kstStamp } from "./kstDay.ts";

export type DailyCount = { day: string; test: string; metric: string; value: number };
export type TestFilter = TestSlug | "all";

export const FUNNEL = [
  { metric: "visit", label: "첫 화면 방문" },
  { metric: "started", label: "테스트 시작(닉네임 화면)" },
  { metric: "result", label: "결과까지 봄" },
  { metric: "paid", label: "결제(전체 풀이)" },
] as const;

export type FunnelRow = { metric: string; label: string; day: number; dayRate: number | null; total: number; totalRate: number | null };

const rate = (n: number, prev: number | null) => (prev === null || prev <= 0 ? null : Math.round((n / prev) * 1000) / 10);
const inTest = (r: DailyCount, test: TestFilter) => test === "all" || r.test === test;

/** day(그 날) 하루 숫자와, 처음부터 그 날까지의 누적 숫자로 단계 표를 만든다. */
export function buildFunnel(rows: DailyCount[], day: string, test: TestFilter = "all"): FunnelRow[] {
  const sum = (metric: string, pred: (d: string) => boolean) =>
    rows.filter((r) => r.metric === metric && inTest(r, test) && pred(r.day)).reduce((s, r) => s + (Number(r.value) || 0), 0);
  let prevDay: number | null = null;
  let prevTotal: number | null = null;
  return FUNNEL.map(({ metric, label }) => {
    const d = sum(metric, (x) => x === day);
    const t = sum(metric, (x) => x <= day);
    const row: FunnelRow = { metric, label, day: d, dayRate: rate(d, prevDay), total: t, totalRate: rate(t, prevTotal) };
    prevDay = d;
    prevTotal = t;
    return row;
  });
}

/** 그 날 포함 최근 날짜별 숫자(표 아래 '최근 7일'). */
export function recentDays(rows: DailyCount[], day: string, days: string[], test: TestFilter = "all"): { day: string; values: Record<string, number> }[] {
  return days
    .filter((d) => d <= day)
    .map((d) => ({
      day: d,
      values: Object.fromEntries(
        [...FUNNEL.map((f) => f.metric), "safety"].map((m) => [m, rows.filter((r) => r.day === d && r.metric === m && inTest(r, test)).reduce((s, r) => s + (Number(r.value) || 0), 0)]),
      ),
    }));
}

/** 결과 한 건이 실제 결제인지: 카카오페이 승인으로 주문 번호가 남은 것만. 마스터 계정 무료 열람(주문 없음)은 결제로 세지 않는다. */
export type ResultLite = { test_type: string; created_at: string; paid_at: string | null; order_id: string | null };
export const isRealPayment = (r: ResultLite) => Boolean(r.paid_at && r.order_id);

/** saju_results → 날짜(한국 시간) × 테스트별 result·paid 숫자. result는 만든 날, paid는 결제한 날로 센다. */
export function resultCounts(results: ResultLite[]): DailyCount[] {
  const m = new Map<string, DailyCount>();
  const add = (day: string, test: string, metric: string) => {
    const k = `${day}|${test}|${metric}`;
    const c = m.get(k) ?? { day, test, metric, value: 0 };
    c.value += 1;
    m.set(k, c);
  };
  for (const r of results) {
    const test = slugOf(r.test_type);
    if (!test) continue;
    const made = kstStamp(r.created_at).slice(0, 10);
    if (made) add(made, test, "result");
    if (isRealPayment(r)) {
      const paid = kstStamp(r.paid_at).slice(0, 10);
      if (paid) add(paid, test, "paid");
    }
  }
  return [...m.values()];
}
