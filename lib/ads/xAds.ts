// X 광고 전환(브라우저 쪽) — 2026-12-03 대표님. 기본 픽셀 코드는 app/layout.tsx.
// ① 어느 화면이든 주소에 twclid(X 광고 클릭 번호)가 있으면 이 기기에 30일 기억 ② 첫 화면("/")을 열면 랜딩 이벤트
// ③ 결제가 끝나면 구매 이벤트. 브라우저 픽셀 이벤트와 서버 이벤트에 같은 conversion_id를 붙여 한 번만 세게 한다.
// 서버로는 클릭 번호만 보낸다(대표님 결정). 클라이언트 전용.
import { isValidTwclid, parseTwclidCookie, TWCLID_TTL_MS, X_EVENTS, X_PIXEL_ID } from "./xConversion";

type Twq = (...args: unknown[]) => void;
type W = Window & { twq?: Twq & { queue?: unknown[]; exe?: unknown } };
const KEY = "ssol_twclid";

function twq(...args: unknown[]) {
  const w = window as W;
  // 기본 픽셀 코드(app/layout.tsx)보다 이 코드가 먼저 돌 수 있다. 그때 대기열만 만들면 기본 코드가 "이미 있다"고 보고
  // X 스크립트(uwt.js)를 안 불러오므로, 기본 코드와 똑같이 스크립트를 불러오고 config를 먼저 넣는다.
  if (!w.twq) {
    const q = function (...a: unknown[]) { (q.queue as unknown[]).push(a); } as Twq & { queue?: unknown[]; version?: string };
    q.queue = [];
    q.version = "1.1";
    w.twq = q;
    const sc = document.createElement("script");
    sc.async = true;
    sc.src = "https://static.ads-twitter.com/uwt.js";
    document.head.appendChild(sc);
    w.twq("config", X_PIXEL_ID);
  }
  w.twq(...args);
}

export function rememberTwclid(): void {
  try {
    const v = new URLSearchParams(window.location.search).get("twclid");
    if (isValidTwclid(v)) window.localStorage.setItem(KEY, JSON.stringify({ v, at: Date.now() }));
  } catch { /* 저장소를 못 쓰면 넘어감 */ }
}

export function currentTwclid(): string | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("twclid");
    if (isValidTwclid(fromUrl)) return fromUrl;
    const s = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { v?: unknown; at?: number } | null;
    if (s && isValidTwclid(s.v) && typeof s.at === "number" && Date.now() - s.at < TWCLID_TTL_MS) return s.v;
  } catch { /* 무시 */ }
  const m = document.cookie.match(/(?:^|;\s*)_twclid=([^;]+)/);
  return parseTwclidCookie(m?.[1]);
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// 첫 화면 접속 — 이 탭에서 한 번만.
export function reportXLanding(): void {
  if (typeof window === "undefined") return;
  try { if (window.sessionStorage.getItem("xLandingSent")) return; window.sessionStorage.setItem("xLandingSent", "1"); } catch { /* 이번 한 번 */ }
  const conversionId = newId("land");
  twq("event", X_EVENTS.landing, { conversion_id: conversionId });
  const twclid = currentTwclid();
  if (twclid) void fetch("/api/ads/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ twclid, conversionId, path: window.location.pathname }), keepalive: true }).catch(() => {});
}

// 결제 완료 — 주문 번호를 conversion_id로(서버 쪽은 승인 API가 같은 번호로 보낸다).
export function reportXPurchase(p: { value: number; orderId: string; item?: { id: string; name: string } }): void {
  if (typeof window === "undefined" || !p.orderId || !(p.value > 0)) return;
  const key = `xPurchaseSent:${p.orderId}`;
  try { if (window.sessionStorage.getItem(key)) return; window.sessionStorage.setItem(key, "1"); } catch { /* X가 conversion_id로 한 번만 센다 */ }
  const value = Math.round(p.value);
  // 상품(이용권)을 알 때만 contents를 넣는다. 이메일·전화번호는 이 결제 흐름에서 입력받지 않으므로 보내지 않는다.
  const contents = p.item ? [{ content_type: "membership", content_id: p.item.id, content_name: p.item.name, content_price: value, num_items: 1 }] : undefined;
  twq("event", X_EVENTS.purchase, { value, currency: "KRW", ...(contents ? { contents } : {}), conversion_id: p.orderId });
}
