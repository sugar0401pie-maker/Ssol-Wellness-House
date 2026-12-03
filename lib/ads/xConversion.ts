// X(트위터) 광고 전환 — 2026-12-03 대표님 요청. 픽셀 rloq6, 이벤트: 랜딩페이지 접속(rlp4k) · 구매(rlp4m).
// 서버가 X 전환 API로 보내는 정보는 대표님 결정대로 "X 광고를 눌러 들어온 클릭 번호(twclid)"만 — 이메일·전화번호·IP·브라우저 정보는 보내지 않는다.
// 클릭 번호가 없으면(광고를 눌러 들어온 게 아니면) 서버에서는 보내지 않고, 브라우저 픽셀 이벤트만 간다.
// 브라우저 이벤트와 서버 이벤트에 같은 conversion_id를 붙여 X가 한 번만 센다. 이 파일은 순수 함수(시험 있음).
export const X_PIXEL_ID = "rloq6";
export const X_EVENTS = { landing: "tw-rloq6-rlp4k", purchase: "tw-rloq6-rlp4m" } as const;
export type XEventKind = keyof typeof X_EVENTS;
export const TWCLID_TTL_MS = 30 * 86400_000;

// 클릭 번호는 X가 붙이는 영문·숫자·-·_ 글자만, 길이 제한.
export function isValidTwclid(v: unknown): v is string {
  return typeof v === "string" && v.length >= 8 && v.length <= 256 && /^[A-Za-z0-9_-]+$/.test(v);
}

// X 픽셀이 남기는 _twclid 쿠키는 JSON({"twclid":"…",…})이거나 값 그대로일 수 있다.
export function parseTwclidCookie(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let v = raw;
  try { v = decodeURIComponent(raw); } catch { /* 그대로 */ }
  try {
    const j = JSON.parse(v) as { twclid?: unknown };
    if (j && typeof j === "object") return isValidTwclid(j.twclid) ? j.twclid : null;
  } catch { /* JSON 아님 */ }
  return isValidTwclid(v) ? v : null;
}

// 전환 id: 주문 번호 또는 브라우저가 만든 값. 영문·숫자·-·_ 만.
export function isValidConversionId(v: unknown): v is string {
  return typeof v === "string" && v.length >= 6 && v.length <= 100 && /^[A-Za-z0-9_-]+$/.test(v);
}

// 화면 주소는 경로만(물음표 뒤 값은 빼서 클릭 번호 등 주소 속 값이 X로 가지 않게).
export function sourceUrl(site: string, path: unknown): string | undefined {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.length > 200) return undefined;
  return site.replace(/\/$/, "") + path.split(/[?#]/)[0];
}

export function buildConversionBody(p: { kind: XEventKind; twclid: string; conversionId: string; time: Date; url?: string; value?: number }) {
  const c: Record<string, unknown> = {
    conversion_time: p.time.toISOString(),
    event_id: X_EVENTS[p.kind],
    conversion_id: p.conversionId,
    identifiers: [{ twclid: p.twclid }],
  };
  if (p.url) c.event_source_url = p.url;
  if (p.kind === "purchase" && typeof p.value === "number" && p.value > 0) {
    c.value = String(Math.round(p.value));
    c.price_currency = "KRW";
    c.number_items = 1;
  }
  return { conversions: [c] };
}
