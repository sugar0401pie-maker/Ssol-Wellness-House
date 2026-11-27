"use client";
import { getAccessToken } from "@/lib/supabase/browser";

// 서버 API 부를 때 로그인 토큰을 붙인다(Authorization: Bearer). 로그인 안 돼 있으면 토큰 없이 보내고, 서버가 401로 답한다.
export async function authFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  return fetch(url, { ...init, headers });
}
