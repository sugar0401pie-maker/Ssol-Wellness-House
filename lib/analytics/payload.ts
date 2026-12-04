// 방문 기록 요청 본문 검사(순수). 화면이 보낸 값을 믿지 않고 모양·길이만 확인한다.
import { classifySource, isTrackedPath, pageGroup, type Source } from "./source.ts";

export type VisitIn = { vid: string; path: string; entry: boolean; loggedIn: boolean; ref: string | null; utmSource: string | null; utmMedium: string | null; utmCampaign: string | null; clid: "google" | "meta" | "x" | null };

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export function parseVisit(b: unknown): VisitIn | null {
  if (!b || typeof b !== "object") return null;
  const o = b as Record<string, unknown>;
  const vid = typeof o.vid === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(o.vid) ? o.vid : null;
  const path = typeof o.path === "string" ? o.path.split(/[?#]/)[0].slice(0, 200) : null;
  if (!vid || !path || !isTrackedPath(path)) return null;
  const clid = o.clid === "google" || o.clid === "meta" || o.clid === "x" ? o.clid : null;
  return {
    vid,
    path,
    entry: o.entry === true,
    loggedIn: o.loggedIn === true,
    ref: str(o.ref, 500),
    utmSource: str(o.utmSource, 60),
    utmMedium: str(o.utmMedium, 60),
    utmCampaign: str(o.utmCampaign, 80),
    clid,
  };
}

// 저장할 한 줄. 유입 경로는 들어온 첫 화면(entry)에서만 본다 — 사이트 안에서 옮겨 다닌 화면은 경로가 없다.
export function visitRow(v: VisitIn, ua: string, day: string) {
  const src: Source | null = v.entry ? classifySource({ referrer: v.ref, utmSource: v.utmSource, utmMedium: v.utmMedium, clid: v.clid, ua }) : null;
  return {
    day,
    vid: v.vid,
    path: v.path,
    page_group: pageGroup(v.path),
    entry: v.entry,
    src_kind: src?.kind ?? null,
    src_label: src?.label ?? null,
    src_host: src?.host ?? null,
    utm_campaign: v.entry ? v.utmCampaign : null,
    logged_in: v.loggedIn,
  };
}
