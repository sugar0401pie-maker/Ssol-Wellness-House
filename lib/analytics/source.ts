// 방문 집계의 순수 규칙(2026-12-04): 어디서 왔는지(유입 경로)와 어떤 화면인지(페이지 묶음). 클라이언트·서버가 같이 쓴다.
// 개인 정보는 다루지 않는다 — 리퍼러는 주소의 호스트만, UTM은 이름표만 본다.

export type SourceKind = "ad" | "search" | "kakao" | "instagram" | "facebook" | "x" | "threads" | "youtube" | "naver" | "ssol" | "internal" | "other" | "direct";
export type Source = { kind: SourceKind; label: string; host: string | null };
export type SourceInput = { referrer?: string | null; utmSource?: string | null; utmMedium?: string | null; clid?: "google" | "meta" | "x" | null; ua?: string | null; selfHost?: string };

const SSOL_SITES: Record<string, string> = {
  "www.ssolwellnesshouse.com": "쏠 웰니스 하우스(메인)",
  "ssolwellnesshouse.com": "쏠 웰니스 하우스(메인)",
  "saju.ssolwellnesshouse.com": "쏠 사주 하우스",
  "tarot.ssolwellnesshouse.com": "쏠 타로 하우스",
  "astro.ssolwellnesshouse.com": "쏠 아스트로 하우스",
  "quiz.ssolwellnesshouse.com": "웰니스 테스트(퀴즈)",
  "ssolwellness.com": "쏠 웰니스(마포)",
  "www.ssolwellness.com": "쏠 웰니스(마포)",
};

const UTM_LABEL: [RegExp, SourceKind, string][] = [
  [/insta/i, "instagram", "인스타그램"],
  [/kakao/i, "kakao", "카카오"],
  [/naver/i, "naver", "네이버"],
  [/google/i, "search", "구글"],
  [/^(x|twitter)$/i, "x", "X"],
  [/threads/i, "threads", "스레드"],
  [/(facebook|meta|^fb$)/i, "facebook", "페이스북"],
  [/youtube/i, "youtube", "유튜브"],
];

function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function classifySource(i: SourceInput): Source {
  const utm = (i.utmSource ?? "").trim().slice(0, 40);
  const paid = /^(cpc|ppc|paid|ads?|display|paid_social|paidsocial)$/i.test((i.utmMedium ?? "").trim());
  if (i.clid) {
    const label = { google: "구글 광고", meta: "메타 광고", x: "X 광고" }[i.clid];
    return { kind: "ad", label, host: null };
  }
  if (utm) {
    const hit = UTM_LABEL.find(([re]) => re.test(utm));
    const name = hit ? hit[2] : utm;
    return paid ? { kind: "ad", label: `광고 · ${name}`, host: null } : { kind: hit ? hit[1] : "other", label: name, host: null };
  }
  const ua = i.ua ?? "";
  const host = hostOf(i.referrer);
  const self = (i.selfHost ?? "app.ssolwellnesshouse.com").toLowerCase();
  if (host && host === self) return { kind: "internal", label: "사이트 안 이동", host };
  if (host && SSOL_SITES[host]) return { kind: "ssol", label: SSOL_SITES[host], host };
  if (host) {
    if (/(^|\.)google\./.test(host)) return { kind: "search", label: "구글 검색", host };
    if (/^(m\.)?search\.naver\.com$/.test(host)) return { kind: "search", label: "네이버 검색", host };
    if (/(^|\.)naver\.com$/.test(host)) return { kind: "naver", label: "네이버(블로그·카페 등)", host };
    if (/(^|\.)bing\.com$/.test(host)) return { kind: "search", label: "Bing 검색", host };
    if (/(^|\.)daum\.net$/.test(host)) return { kind: "search", label: "다음", host };
    if (/(^|\.)(yahoo|duckduckgo|ecosia)\./.test(host)) return { kind: "search", label: "기타 검색", host };
    if (/(^|\.)kakao\.com$/.test(host)) return { kind: "kakao", label: "카카오", host };
    if (/(^|\.)instagram\.com$/.test(host)) return { kind: "instagram", label: "인스타그램", host };
    if (/(^|\.)facebook\.com$/.test(host)) return { kind: "facebook", label: "페이스북", host };
    if (/^(t\.co|(.+\.)?x\.com|(.+\.)?twitter\.com)$/.test(host)) return { kind: "x", label: "X", host };
    if (/(^|\.)threads\.(net|com)$/.test(host)) return { kind: "threads", label: "스레드", host };
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return { kind: "youtube", label: "유튜브", host };
    if (/(^|\.)ssolwellnesshouse\.com$/.test(host)) return { kind: "ssol", label: "쏠 웰니스 하우스(기타)", host };
    return { kind: "other", label: host.replace(/^www\./, ""), host };
  }
  // 리퍼러가 없을 때: 앱 안 브라우저면 그 앱에서 온 것
  if (/KAKAOTALK/i.test(ua)) return { kind: "kakao", label: "카카오톡", host: null };
  if (/Instagram/i.test(ua)) return { kind: "instagram", label: "인스타그램", host: null };
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { kind: "facebook", label: "페이스북", host: null };
  if (/Barcelona/i.test(ua)) return { kind: "threads", label: "스레드", host: null };
  if (/NAVER\(inapp/i.test(ua)) return { kind: "naver", label: "네이버 앱", host: null };
  return { kind: "direct", label: "직접 입력·북마크·앱", host: null };
}

// 페이지 묶음(관리자 화면에서 보기 좋게)
const GROUPS: [RegExp, string][] = [
  [/^\/$/, "첫 화면"],
  [/^\/community\/?$/, "쏠마을 목록"],
  [/^\/community\/\d+\/?$/, "쏠마을 글"],
  [/^\/community(\/|$)/, "쏠마을(검색·글쓰기)"],
  [/^\/(board|worry)(\/|$)/, "고민 타파"],
  [/^\/about(\/|$)/, "소개"],
  [/^\/(signup|login)(\/|$)/, "로그인·가입"],
  [/^\/onboarding(\/|$)/, "온보딩"],
  [/^\/chat(\/|$)/, "채팅"],
  [/^\/home\/?$/, "홈"],
  [/^\/(pricing|packages)(\/|$)/, "이용권"],
  [/^\/challenge(\/|$)/, "갓생러모임"],
  [/^\/lantern(\/|$)/, "풍등"],
  [/^\/soundbath(\/|$)/, "사운드 배스"],
  [/^\/mypage(\/|$)/, "마이페이지"],
  [/^\/(legal|help)(\/|$)/, "약관·도움"],
  [/^\/report(\/|$)/, "리포트"],
];
export function pageGroup(path: string): string {
  return GROUPS.find(([re]) => re.test(path))?.[1] ?? "기타";
}

// 세지 않는 주소(관리자·API) — 화면 쪽에서 아예 보내지 않는다
export const isTrackedPath = (path: string) => path.startsWith("/") && !/^\/(admin|api)(\/|$)/.test(path);

// 검색엔진·미리보기 로봇은 세지 않는다
export const isBotUa = (ua: string) =>
  !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|kakaotalk-scrap|Yeti\/|Daumoa|HeadlessChrome|Lighthouse|PageSpeed|curl\/|python|node-fetch|axios/i.test(ua);

// 한국 날짜(YYYY-MM-DD)
export function kstDay(d: Date): string {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}
