// 구글 광고(Google Ads) 전환 — 2026-11-24 대표님 요청. 태그(gtag.js, AW-18592628933)는 app/layout.tsx가 모든 페이지에 붙인다.
// 결제 전환은 카카오페이 승인이 서버에서 끝난 직후 한 번만 보낸다(components/app/PricingSuccessPage.tsx).
// value = 실제 결제 금액(원), transaction_id = 주문 번호(chat_entitlements.id) — 같은 주문이 두 번 세지지 않게(구글도 같은 번호를 한 번만 센다).
// 개인정보(이메일·이름)는 보내지 않는다. 클라이언트 전용.
export const GOOGLE_ADS_ID = "AW-18592628933";

type Gtag = (...args: unknown[]) => void;
type W = Window & { dataLayer?: unknown[]; gtag?: Gtag };

const SENT_KEY = (orderId: string) => `adsPurchaseSent:${orderId}`;

export function reportPurchase(p: { value: number; transactionId: string }): boolean {
  if (typeof window === "undefined" || !p.transactionId || !(p.value > 0)) return false;
  try {
    if (window.sessionStorage.getItem(SENT_KEY(p.transactionId))) return false; // 새로고침해도 다시 보내지 않게
  } catch {
    // 저장소를 못 써도 구글이 transaction_id로 한 번만 센다
  }
  const w = window as W;
  // 태그가 아직 다 불러와지기 전이어도 dataLayer에 쌓아 두면 태그가 불러와진 뒤 보낸다.
  w.dataLayer = w.dataLayer || [];
  if (!w.gtag) w.gtag = function gtag() { w.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
  w.gtag("event", "purchase", { value: Math.round(p.value), currency: "KRW", transaction_id: p.transactionId });
  try {
    window.sessionStorage.setItem(SENT_KEY(p.transactionId), "1");
  } catch {
    // 무시
  }
  return true;
}

// ───── 가입 전환(대표님 2026-12-02: 구글 광고에서 새로 가입했는지 보려고) ─────
// 새 계정이 만들어진 직후 1번만(카카오·네이버·이메일 공통). 받은 코드의 계정(AW-18553333488)이 위 결제 전환 계정과 달라서,
// app/layout.tsx가 두 계정을 모두 config한다.
// "새 계정" = 로그인한 계정이 만들어진 지 1시간 안. 이메일 가입은 인증번호를 받을 때 계정이 생기고 비밀번호까지 마친 뒤 로그인돼서 여유를 둠.
// 같은 계정은 이 브라우저에서 한 번만(localStorage). 다른 사이트(퀴즈·타로)에서 먼저 만든 계정으로 처음 들어오면 새 가입으로 치지 않는다.
export const SIGNUP_ADS_ID = "AW-18553333488";
const SIGNUP_SEND_TO = `${SIGNUP_ADS_ID}/8bLTCL38vcMdEPDN9Y5F`;
const NEW_ACCOUNT_MS = 60 * 60 * 1000;

export function isNewAccount(createdAt: string | undefined, now = Date.now()): boolean {
  const t = createdAt ? new Date(createdAt).getTime() : NaN;
  return Number.isFinite(t) && now - t >= -60_000 && now - t <= NEW_ACCOUNT_MS;
}

export function reportSignupIfNew(user: { id: string; created_at?: string; is_anonymous?: boolean } | null | undefined): boolean {
  if (typeof window === "undefined" || !user?.id || user.is_anonymous === true || !isNewAccount(user.created_at)) return false;
  const key = `adsSignupSent:${user.id}`;
  try {
    if (window.localStorage.getItem(key)) return false;
  } catch {
    // 저장소를 못 쓰면 이번 한 번만 보낸다
  }
  const w = window as W;
  w.dataLayer = w.dataLayer || [];
  if (!w.gtag) w.gtag = function gtag() { w.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
  w.gtag("event", "conversion", { send_to: SIGNUP_SEND_TO, value: 1.0, currency: "KRW" });
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // 무시
  }
  return true;
}
