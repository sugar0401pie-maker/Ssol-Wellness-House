// 이벤트 기록(엔진 v1.21.0 개발 요청서 ② · 02_데이터/event_log.json, 대표님 2026-12-03 "만들어").
// 화면과 서버가 같이 쓰는 순수 부분: 이벤트 이름과, 이벤트마다 남겨도 되는 값의 모양.
// 남기지 않는 것(event_log.json never_log): 생년월일·태어난 시각·여덟 글자, 고민 글 원문(글자 수 구간만), 닉네임·이메일·전화번호.
// 그래서 서버는 이 표에 없는 칸을 버리고, 글자 칸은 정해진 값이나 짧은 코드만 받는다.

type Kind = "bool" | "int" | { oneOf: readonly string[] } | "code" | "label";

const PAGE_KEY = "code"; // p1 · p2 · p3 · p3b … (엔진 쪽 키)
const CHANNELS = ["kakao", "link", "instagram", "x", "naver_blog"] as const;

export const EVENTS = {
  landing_view: { referrer: { oneOf: ["", "kakao", "instagram", "naver", "google", "x", "facebook", "daum", "ssol", "other"] } },
  about_sal_view: { step: "int" },
  birth_submit: { has_hour: "bool" },
  worry_submit: { len_bucket: { oneOf: ["0", "1-20", "21-40", "41-100", "101+"] }, skipped: "bool", example_variant: { oneOf: ["A", "B", "site"] } },
  login_view: {},
  login_success: { method: { oneOf: ["kakao", "naver", "email", "other"] }, is_new: "bool" },
  login_leave: { reason: { oneOf: ["close", "idle"] } },
  // sub = 원래 세부(엔진이 가까운 세부로 넘겨 읽었으면 worryParse.subId0), sub_fill = 세부를 채운 방법(엔진 v1.22.0)
  result_page_view: { page_key: PAGE_KEY, page_no: "int", sub: "code", sub_fill: { oneOf: ["kept", "judge", "sub_from_frame", "sub_from_area", "sub_from_test"] }, answer_type: "label" },
  result_complete: {},
  paywall_view: { page_key: PAGE_KEY },
  paywall_click: { page_key: PAGE_KEY },
  checkout_view: { page_key: PAGE_KEY },
  pay_success: { price: "int", sec_from_result: "int" },
  pay_fail: { reason: "label" },
  share_click: { page_key: PAGE_KEY, channel: { oneOf: CHANNELS } },
  share_landing: { utm_medium: "code", utm_campaign: "code", utm_content: "code" },
  save_click: { page_key: PAGE_KEY },
  challenge_start: { page_key: PAGE_KEY },
  sowella_click: { page_key: PAGE_KEY, target: { oneOf: ["chat", "lantern", "banner"] } },
  safety_screen_view: { level: { oneOf: ["urgent", "watch", "other"] } },
} as const satisfies Record<string, Record<string, Kind>>;

export type EventName = keyof typeof EVENTS;
export type EventProps = Record<string, string | number | boolean>;

export const isEventName = (v: unknown): v is EventName => typeof v === "string" && Object.prototype.hasOwnProperty.call(EVENTS, v);

const CODE = /^[A-Za-z0-9_.:-]{1,40}$/;
const LABEL = /^[가-힣A-Za-z0-9 _.-]{1,30}$/; // 엔진의 짧은 한글 이름(예: 시기형)·오류 코드

/** 표에 있는 칸만, 맞는 모양으로만 남긴다(나머지는 버림). */
export function cleanProps(name: EventName, raw: unknown): EventProps {
  const spec = EVENTS[name] as Record<string, Kind>;
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: EventProps = {};
  for (const [k, kind] of Object.entries(spec)) {
    const v = r[k];
    if (v === undefined || v === null) continue;
    if (kind === "bool") {
      if (typeof v === "boolean") out[k] = v;
    } else if (kind === "int") {
      const n = typeof v === "number" ? v : Number(v);
      if (Number.isFinite(n) && n >= 0 && n < 1e9) out[k] = Math.round(n);
    } else if (kind === "code") {
      if (typeof v === "string" && CODE.test(v)) out[k] = v;
    } else if (kind === "label") {
      if (typeof v === "string" && LABEL.test(v)) out[k] = v;
    } else if (typeof v === "string" && kind.oneOf.includes(v)) out[k] = v;
  }
  return out;
}

/** 고민 글 → 글자 수 구간(글 자체는 보내지 않는다). 공백을 뺀 글자 수. */
export function lenBucket(text: string): "0" | "1-20" | "21-40" | "41-100" | "101+" {
  const n = Array.from(text.replace(/\s/g, "")).length;
  return n === 0 ? "0" : n <= 20 ? "1-20" : n <= 40 ? "21-40" : n <= 100 ? "41-100" : "101+";
}

/** 들어온 곳 주소 → 큰 이름만(주소 전체·검색어는 남기지 않음). 같은 사이트 안 이동은 빈 값. */
export function referrerKind(ref: string, selfHost: string): string {
  if (!ref) return "";
  let host = "";
  try {
    host = new URL(ref).hostname.toLowerCase();
  } catch {
    return "other";
  }
  if (host === selfHost) return "";
  const rules: [RegExp, string][] = [
    [/kakao/, "kakao"],
    [/instagram/, "instagram"],
    [/naver/, "naver"],
    [/google/, "google"],
    [/(^|\.)x\.com$|twitter|t\.co$/, "x"],
    [/facebook|fb\./, "facebook"],
    [/daum/, "daum"],
    [/ssolwellness/, "ssol"],
  ];
  return rules.find(([re]) => re.test(host))?.[1] ?? "other";
}

/** 로그인 수단 이름을 하나로(카카오·네이버·이메일). */
export function loginMethod(provider: string | null | undefined): "kakao" | "naver" | "email" | "other" | "none" {
  if (!provider) return "none";
  const p = provider.toLowerCase();
  if (p.includes("kakao")) return "kakao";
  if (p.includes("naver")) return "naver";
  if (p === "email") return "email";
  return "other";
}
