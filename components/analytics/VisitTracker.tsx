"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getBrowserClient, getAccessToken } from "@/lib/supabase/browser";
import { isTrackedPath } from "@/lib/analytics/source";

// 방문 집계(2026-12-04 대표님 — 관리자 화면의 방문자·로그인·유입 경로·가입 경로).
// - 화면을 열 때마다 /api/track/visit에 한 번(이 기기 무작위 번호, 화면 경로, 로그인 여부). 이 탭에서 처음 연 화면이면 들어온 경로(리퍼러·UTM)도.
// - 이 기기에서 맨 처음 들어온 화면·경로를 기억해 두었다가, 로그인한 계정에 한 번만 보낸다(가입 경로).
// 저장소가 막힌 브라우저에서도 화면은 그대로 동작한다(전부 try/catch, 실패는 무시).
const VID = "ssol.vid";
const TAB = "ssol.v.tab";
const FIRST = "ssol.ft";
const SENT = "ssol.ft.sent.";

function get(store: Storage | undefined, k: string): string | null {
  try { return store?.getItem(k) ?? null; } catch { return null; }
}
function set(store: Storage | undefined, k: string, v: string) {
  try { store?.setItem(k, v); } catch { /* 저장 불가 브라우저 */ }
}
function vid(): string {
  const have = get(globalThis.localStorage, VID);
  if (have) return have;
  const id = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
  set(globalThis.localStorage, VID, id);
  return id;
}
function clidOf(q: URLSearchParams): "google" | "meta" | "x" | null {
  if (q.get("gclid") || q.get("gbraid") || q.get("wbraid")) return "google";
  if (q.get("fbclid")) return "meta";
  if (q.get("twclid")) return "x";
  return null;
}

export default function VisitTracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path || !isTrackedPath(path)) return;
    let cancelled = false;
    (async () => {
      const entry = !get(globalThis.sessionStorage, TAB);
      if (entry) set(globalThis.sessionStorage, TAB, "1");
      const q = new URLSearchParams(location.search);
      const src = entry
        ? { ref: document.referrer || null, utmSource: q.get("utm_source"), utmMedium: q.get("utm_medium"), utmCampaign: q.get("utm_campaign"), clid: clidOf(q) }
        : {};
      if (entry && !get(globalThis.localStorage, FIRST)) set(globalThis.localStorage, FIRST, JSON.stringify({ path, at: new Date().toISOString(), ua: navigator.userAgent, ...src }));
      let userId: string | null = null;
      try {
        const { data } = (await getBrowserClient()?.auth.getSession()) ?? { data: { session: null } };
        const u = data.session?.user;
        if (u && u.is_anonymous !== true) userId = u.id;
      } catch { /* 세션을 못 읽으면 로그인 안 한 것으로 */ }
      if (cancelled) return;
      const body = JSON.stringify({ vid: vid(), path, entry, loggedIn: !!userId, ...src });
      try {
        if (!navigator.sendBeacon?.("/api/track/visit", new Blob([body], { type: "application/json" })))
          void fetch("/api/track/visit", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
      } catch { /* 무시 */ }
      // 가입 경로: 이 계정에 아직 안 보냈으면 한 번
      const first = get(globalThis.localStorage, FIRST);
      if (userId && first && !get(globalThis.localStorage, SENT + userId)) {
        const token = await getAccessToken().catch(() => null);
        if (!token || cancelled) return;
        const res = await fetch("/api/track/first-touch", { method: "POST", body: first, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } }).catch(() => null);
        if (res?.ok) set(globalThis.localStorage, SENT + userId, "1");
      }
    })();
    return () => { cancelled = true; };
  }, [path]);
  return null;
}
