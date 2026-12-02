"use client";
import { getAccessToken, getBrowserClient } from "@/lib/supabase/browser";
import { getStoredAccessCode } from "@/lib/security/accessCodeClient";

// 쏠마을 API 부르기(화면). 로그인 토큰과 접속 코드를 붙인다. 401이면 부르는 쪽이 로그인 안내 팝업을 띄운다.
export async function communityFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  const code = getStoredAccessCode();
  return fetch(path, {
    ...init,
    headers: { ...(init.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(code ? { "x-access-code": code } : {}) },
    cache: "no-store",
  });
}

// 익명(임시) 세션은 로그인으로 치지 않는다(AuthGate와 같은 기준 — 서버도 익명 토큰을 거부).
export async function isLoggedIn(): Promise<boolean> {
  const supabase = getBrowserClient();
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return !!data.session && data.session.user?.is_anonymous !== true;
}
