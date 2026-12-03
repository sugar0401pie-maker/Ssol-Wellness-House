import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { userFromToken } from "../store";
import { isTestSlug } from "../tests";
import { sanitizeUtm } from "../admin/utm";
import { cleanProps, isEventName, loginMethod } from "./spec";

// 이벤트 한 줄 저장(표 saju_events — supabase/saju_events.sql). 부가 기능이라 실패해도(표 없음·오류) 경고만 남긴다.
// 계정 번호·로그인 수단은 토큰에서 서버가 읽는다. 화면이 보낸 칸은 spec.ts 표대로 다시 거른다.

let sb: SupabaseClient | null | undefined;
function db(): SupabaseClient | null {
  if (sb !== undefined) return sb;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  sb = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return sb;
}

const SID = /^[a-z0-9-]{8,40}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type EventRow = {
  name: string;
  session_id: string;
  test: string | null;
  user_id: string | null;
  login_method: string;
  paid: boolean | null;
  result_id: string | null;
  props: Record<string, unknown>;
  utm: unknown;
};

/** 받은 본문 → 저장할 한 줄(맞지 않으면 null). 토큰 확인은 따로(userOf). */
export function eventRow(body: unknown, user: { id: string; provider: string | null } | null): EventRow | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (!isEventName(b.name)) return null;
  const sid = typeof b.session_id === "string" ? b.session_id : "";
  if (!SID.test(sid)) return null;
  const test = typeof b.test === "string" && isTestSlug(b.test) ? b.test : null;
  const rid = typeof b.result_id === "string" && UUID.test(b.result_id) ? b.result_id.toLowerCase() : null;
  return {
    name: b.name,
    session_id: sid,
    test,
    user_id: user?.id ?? null,
    login_method: user ? loginMethod(user.provider) : "none",
    paid: typeof b.paid === "boolean" ? b.paid : null,
    result_id: rid,
    props: cleanProps(b.name, b.props),
    utm: sanitizeUtm(b.utm),
  };
}

export async function userOf(req: Request): Promise<{ id: string; provider: string | null } | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!token) return null;
  const u = await userFromToken(token).catch(() => null);
  return u ? { id: u.id, provider: u.provider } : null;
}

export async function saveEvent(row: EventRow): Promise<void> {
  const c = db();
  if (!c) return;
  try {
    const { error } = await c.from("saju_events").insert(row);
    if (error) console.warn("[saju] 이벤트 저장 실패:", row.name, error.code ?? error.message);
  } catch (e) {
    console.warn("[saju] 이벤트 저장 실패:", row.name, e instanceof Error ? e.message : "unknown");
  }
}
