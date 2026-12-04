// 이벤트 → 방문(session) 단위 한 줄(개발 요청서 ② 내보내기: 본 쪽 목록 · 마지막으로 본 쪽 · 결제 상자를 본 쪽 · 결제 여부 ·
// 공유 횟수와 경로 · 챌린지 시작 여부 · 쏘웰라 이동 여부 · 로그인 수단 · utm). 순수 함수 — 시험(admin.test.ts) 있음.
import { kstToday } from "./kstDay.ts";

export type EventRecord = {
  ts: string;
  name: string;
  session_id: string;
  test: string | null;
  user_id: string | null;
  login_method: string | null;
  paid: boolean | null;
  props: Record<string, unknown> | null;
  utm: Record<string, unknown> | null;
};

export const SESSION_HEADER = [
  "방문 번호", "시작 시각(한국)", "테스트", "로그인 수단", "계정 번호", "들어온 곳",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "공유로 들어옴",
  "살 소개 본 장", "생년월일 입력", "태어난 시각 앎", "고민 입력(글자 수)", "고민 건너뜀", "예시 판",
  "로그인 화면 봄", "로그인 완료", "새로 가입", "로그인 화면 떠남",
  "고민 세부", "세부 채운 방법", "본 쪽 목록", "마지막으로 본 쪽", "끝까지 봄", "결제 상자를 본 쪽", "결제 버튼 누름", "결제 화면 감",
  "결제 여부", "결제 금액", "결과 1쪽부터 결제까지(초)", "결제 실패·취소",
  "공유 횟수", "공유 경로", "저장 누름", "챌린지 시작", "쏘웰라 AI 이동", "위기 안내 화면",
] as const;
export const SESSION_WIDTHS = [12, 18, 10, 10, 38, 10, 14, 12, 18, 18, 10, 10, 8, 8, 12, 8, 8, 8, 8, 8, 10, 16, 14, 40, 12, 8, 24, 8, 8, 8, 10, 12, 18, 8, 16, 8, 8, 14, 8];

const TEST_LABEL: Record<string, string> = { total: "종합사주", love: "연애운", career: "직장운", money: "재물운" };
const s = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "");
const yn = (b: boolean) => (b ? "O" : "");
const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];

function kstTime(ts: string): string {
  const d = new Date(Date.parse(ts) + 9 * 3600_000);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 16).replace("T", " ");
}

/** 방문마다 한 줄. 첫 이벤트가 day(한국 날짜) 이하인 방문만, 시작 시각 순. */
export function sessionRows(events: EventRecord[], day: string): string[][] {
  const by = new Map<string, EventRecord[]>();
  for (const e of events) {
    if (!e.session_id) continue;
    const xs = by.get(e.session_id) ?? [];
    xs.push(e);
    by.set(e.session_id, xs);
  }
  const rows: { start: string; row: string[] }[] = [];
  for (const [sid, xs] of by) {
    xs.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
    const start = xs[0].ts;
    if (kstToday(new Date(start)) > day) continue;
    const of = (n: string) => xs.filter((e) => e.name === n);
    const p = (e: EventRecord | undefined, k: string) => s(e?.props?.[k]);
    const utmEv = xs.find((e) => e.utm && s(e.utm.source));
    const u = (k: string) => s(utmEv?.utm?.[k]);
    const login = [...xs].reverse().find((e) => e.login_method && e.login_method !== "none");
    const views = of("result_page_view");
    const pages = uniq(views.map((e) => p(e, "page_key")));
    const pay = of("pay_success");
    const paid = pay.length > 0 || views.some((e) => e.paid === true);
    const shares = of("share_click");
    const worry = of("worry_submit").at(-1);
    const birth = of("birth_submit").at(-1);
    const ls = of("login_success").at(-1);
    const sow = uniq(of("sowella_click").map((e) => p(e, "target")));
    rows.push({
      start,
      row: [
        sid.slice(0, 8),
        kstTime(start),
        uniq(xs.map((e) => TEST_LABEL[e.test ?? ""] ?? "")).join(", "),
        login?.login_method ?? "none",
        login?.user_id ?? xs.find((e) => e.user_id)?.user_id ?? "",
        p(of("landing_view")[0], "referrer"),
        u("source"), u("medium"), u("campaign"), u("content"),
        yn(of("share_landing").length > 0),
        uniq(of("about_sal_view").map((e) => p(e, "step"))).join(", "),
        yn(Boolean(birth)),
        birth ? yn(p(birth, "has_hour") === "true") : "",
        p(worry, "len_bucket"),
        worry ? yn(p(worry, "skipped") === "true") : "",
        p(worry, "example_variant"),
        yn(of("login_view").length > 0),
        yn(Boolean(ls)),
        ls ? yn(p(ls, "is_new") === "true") : "",
        p(of("login_leave").at(-1), "reason"),
        p(views.at(-1), "sub"),
        p(views.at(-1), "sub_fill"),
        pages.join(", "),
        p(views.at(-1), "page_key"),
        yn(of("result_complete").length > 0),
        uniq(of("paywall_view").map((e) => p(e, "page_key"))).join(", "),
        yn(of("paywall_click").length > 0),
        yn(of("checkout_view").length > 0),
        yn(paid),
        pay.length ? p(pay.at(-1), "price") : "",
        pay.length ? p(pay.at(-1), "sec_from_result") : "",
        uniq(of("pay_fail").map((e) => p(e, "reason"))).join(", "),
        shares.length ? String(shares.length) : "",
        uniq(shares.map((e) => p(e, "channel"))).join(", "),
        yn(of("save_click").length > 0),
        yn(of("challenge_start").length > 0),
        sow.join(", "),
        yn(of("safety_screen_view").length > 0),
      ],
    });
  }
  return rows.sort((a, b) => Date.parse(a.start) - Date.parse(b.start)).map((r) => r.row);
}
