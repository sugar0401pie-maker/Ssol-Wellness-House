// 관리자 엑셀의 한 줄(대표님 2026-12-03, 쏠 타로 하우스 관리자 엑셀과 같은 방식). 순수 함수 — 시험: admin.test.ts
// 생년월일·태어난 시간·지역·성별도 넣는다(대표님 2026-12-03 "생년월일까지 넣음"). 고민 글·이메일까지 들어가는 파일이라 공유·보관에 주의.
import type { Cell } from "./xlsx.ts";
import { kstStamp } from "./kstDay.ts";
import { birthFromSaved } from "../lastBirth.ts";
import { isTestSlug, slugOf, testName } from "../tests.ts";
import { isRealPayment } from "./funnel.ts";
import { sanitizeUtm } from "./utm.ts";

export type ExportResult = {
  id: string;
  created_at: string;
  test_type: string;
  nickname: string;
  worry_text: string;
  safety_level: string;
  paid_at: string | null;
  order_id: string | null;
  paid_amount: number | null;
  user_id: string | null;
  utm: unknown;
  birth: unknown; // report->birth(입력 그대로, 2026-11-30부터)
  input: unknown; // report->page->input(엔진 입력 — 예전 결과에서 생년월일을 되살릴 때)
  sub?: string | null; // 엔진이 읽은 고민 세부(worryParse.subId)
  sub0?: string | null; // 가까운 세부로 넘겨 읽기 전 원래 세부(엔진 v1.22.0 worryParse.subId0)
  sub_fill?: string | null; // 세부를 채운 방법(엔진 v1.22.0 subFill) — 그 전 결과는 빈칸
};
// phone = 쏘웰라 계정 프로필(profiles.phone, 같은 로그인 계정)에 적은 휴대전화. 적지 않았으면 빈칸.
export type ExportUser = { email: string | null; provider: string | null; providers: string[] | null; phone?: string | null };

export const EXPORT_HEADER = [
  "결과 번호", "만든 시각(한국)", "테스트", "닉네임", "이메일", "연락처", "로그인 수단", "고민 글", "안전 단계", "고민 세부", "세부 채운 방법",
  "양력/음력", "생년월일", "태어난 시간", "태어난 곳", "성별",
  "결제", "결제 시각(한국)", "결제 금액(원)", "주문 번호",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
];
export const EXPORT_WIDTHS = [38, 17, 9, 12, 28, 14, 10, 60, 10, 16, 14, 10, 12, 14, 8, 8, 10, 17, 11, 30, 12, 10, 18, 18, 12];

const PROVIDER: Record<string, string> = { email: "이메일", kakao: "카카오", "custom:naver": "네이버", naver: "네이버", google: "구글", apple: "애플" };
export function providerLabel(u: ExportUser | null | undefined, userId: string | null): string {
  if (!userId) return "로그인 안 함";
  if (!u) return "계정 없음(탈퇴 등)";
  const p = u.provider ?? u.providers?.[0] ?? null;
  return p ? (PROVIDER[p] ?? p) : "알 수 없음";
}

const SAFETY: Record<string, string> = { none: "보통", watch: "주의", urgent: "위기" };
const pad = (n: number) => String(n).padStart(2, "0");

export function exportRow(r: ExportResult, u: ExportUser | null | undefined): Cell[] {
  const slug = slugOf(r.test_type);
  const b = birthFromSaved(r.birth, r.input);
  const utm = sanitizeUtm(r.utm);
  const paid = isRealPayment(r) ? "결제" : r.paid_at ? "무료 열람" : "";
  return [
    r.id,
    kstStamp(r.created_at),
    slug ? testName(slug) : r.test_type,
    r.nickname,
    u?.email ?? "",
    u?.phone ?? "",
    providerLabel(u, r.user_id),
    r.worry_text,
    SAFETY[r.safety_level] ?? r.safety_level,
    r.sub0 || r.sub || "",
    r.sub_fill ?? "",
    b?.calendar ?? "",
    b ? `${b.year}-${pad(b.month)}-${pad(b.day)}` : "",
    b ? (b.timeKnown ? `${pad(b.hour)}:${pad(b.minute)}` : (b.timeSlot ?? "모름")) : "",
    b?.region ?? "",
    b?.gender ?? "",
    paid,
    kstStamp(r.paid_at),
    isRealPayment(r) ? (r.paid_amount ?? "") : "",
    r.order_id ?? "",
    utm?.source ?? "", utm?.medium ?? "", utm?.campaign ?? "", utm?.content ?? "", utm?.term ?? "",
  ];
}

// 광고 소재별 집계 엑셀. 한 줄 = 날짜 × 테스트 × utm_source × utm_campaign × utm_content.
// 방문·시작은 saju_utm_counts(날짜별 숫자), 결과·결제는 saju_results.utm(결과에 붙은 광고 값)에서 센다.
export type UtmCountRow = { day: string; test: string; source: string; campaign: string; content: string; metric: string; value: number };
export const UTM_HEADER = ["날짜", "테스트", "utm_source", "utm_campaign", "utm_content", "방문", "테스트 시작", "결과까지 봄", "결제 건수", "결제 금액(원)"];
export const UTM_WIDTHS = [12, 9, 12, 22, 22, 8, 10, 11, 9, 13];
const UTM_METRICS = ["visit", "started", "result", "paid", "paid_krw"] as const;

/** 결과마다 붙은 utm → result(만든 날)·paid·paid_krw(결제한 날) 숫자. utm이 없는 결과는 세지 않는다. */
export function utmResultCounts(results: Pick<ExportResult, "test_type" | "created_at" | "paid_at" | "order_id" | "paid_amount" | "utm">[]): UtmCountRow[] {
  const out: UtmCountRow[] = [];
  for (const r of results) {
    const u = sanitizeUtm(r.utm);
    const test = slugOf(r.test_type);
    if (!u || !test) continue;
    const base = { test, source: u.source, campaign: u.campaign, content: u.content };
    out.push({ ...base, day: kstStamp(r.created_at).slice(0, 10), metric: "result", value: 1 });
    if (isRealPayment(r)) {
      const day = kstStamp(r.paid_at).slice(0, 10);
      out.push({ ...base, day, metric: "paid", value: 1 }, { ...base, day, metric: "paid_krw", value: Number(r.paid_amount) || 0 });
    }
  }
  return out;
}

export function utmSummaryRows(counts: UtmCountRow[]): Cell[][] {
  const groups = new Map<string, Record<string, number> & { _k: string[] }>();
  for (const c of counts) {
    const k = [c.day, c.test, c.source, c.campaign, c.content];
    const id = k.join("\u0000");
    const g = groups.get(id) ?? Object.assign({} as Record<string, number>, { _k: k });
    g[c.metric] = (g[c.metric] ?? 0) + c.value;
    groups.set(id, g);
  }
  return [...groups.values()]
    .sort((a, b) => a._k.join("|").localeCompare(b._k.join("|")))
    .map((g) => {
      const slug = isTestSlug(g._k[1]) ? g._k[1] : null;
      return [g._k[0], slug ? testName(slug) : g._k[1], g._k[2] || "없음", g._k[3] || "없음", g._k[4] || "없음", ...UTM_METRICS.map((m) => g[m] ?? 0)];
    });
}
