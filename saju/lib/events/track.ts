"use client";
// 이벤트 보내기(개발 요청서 ②). 방문(session) = 이 탭이 열려 있는 동안 — sessionStorage에 임의 번호를 둔다.
// 로그인돼 있으면 토큰을 붙여 보내고, 계정 번호·로그인 수단은 서버가 토큰에서 읽는다(화면이 보낸 값을 믿지 않음).
// 생년월일·고민 글·닉네임·이메일·전화번호는 보내지 않는다(lib/events/spec.ts가 서버에서도 한 번 더 거른다).
// 실패해도 화면에는 아무 영향이 없다.
import { getAccessToken } from "@/lib/supabase/browser";
import { currentUtm } from "@/lib/admin/ping";
import { isTestSlug, type TestSlug } from "@/lib/tests";
import type { EventName, EventProps } from "./spec";

const SID_KEY = "saju_sid";
const TEST_KEY = "saju_ev_test";

function store(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function sessionId(): string {
  const s = store();
  let v = s?.getItem(SID_KEY) ?? "";
  if (!/^[a-z0-9-]{8,40}$/.test(v)) {
    v = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    s?.setItem(SID_KEY, v);
  }
  return v;
}

/** 이 방문에서 보고 있는 테스트(결과 화면처럼 주소에 테스트가 없을 때 쓴다). */
export function rememberTest(test: TestSlug): void {
  store()?.setItem(TEST_KEY, test);
}
function currentTest(explicit?: TestSlug | null): TestSlug | null {
  if (explicit) return explicit;
  const seg = window.location.pathname.split("/")[1] ?? "";
  if (isTestSlug(seg)) return seg;
  const t = store()?.getItem(TEST_KEY) ?? "";
  return isTestSlug(t) ? t : null;
}

/** 같은 방문에서 한 번만(같은 열쇠면 다시 보내지 않음). 처음이면 true. */
export function firstTime(key: string): boolean {
  const s = store();
  if (!s) return true;
  const k = `saju_ev_once_${key}`;
  if (s.getItem(k)) return false;
  s.setItem(k, "1");
  return true;
}

/** 결과 1쪽을 처음 본 시각(결제까지 몇 초 걸렸는지 재려고). */
export function markResultStart(resultId: string): void {
  const s = store();
  const k = `saju_ev_r1_${resultId}`;
  if (s && !s.getItem(k)) s.setItem(k, String(Date.now()));
}
export function secSinceResultStart(resultId: string): number | null {
  const v = Number(store()?.getItem(`saju_ev_r1_${resultId}`) ?? "");
  return Number.isFinite(v) && v > 0 ? Math.max(0, Math.round((Date.now() - v) / 1000)) : null;
}

export function track(name: EventName, props: EventProps = {}, opt: { test?: TestSlug | null; paid?: boolean; resultId?: string } = {}): void {
  try {
    const test = currentTest(opt.test);
    if (opt.test) rememberTest(opt.test);
    const body = JSON.stringify({ name, props, test, session_id: sessionId(), utm: currentUtm(), paid: opt.paid ?? null, result_id: opt.resultId ?? null });
    void getAccessToken()
      .catch(() => null)
      .then((token) =>
        fetch("/api/events", {
          method: "POST",
          headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
          body,
          keepalive: true,
        }),
      )
      .catch(() => {});
  } catch {
    /* 저장소를 못 쓰는 브라우저 등 — 기록만 빠진다 */
  }
}
