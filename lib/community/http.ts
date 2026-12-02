import "server-only";
import { NextResponse } from "next/server";
import { getUserIdFromAuthHeader } from "@/lib/supabase/auth";
import { checkAccessCode } from "@/lib/security/accessCode";

// 쏠마을 API 공통: 값을 바꾸는 요청은 로그인(익명 토큰 거부) + 접속 코드 확인. 응답은 캐시하지 않는다.
export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (error: string, status: number, code?: string) => json({ error, ...(code ? { code } : {}) }, status);

export async function requireMember(req: Request): Promise<{ ok: true; userId: string } | { ok: false; res: NextResponse }> {
  if (!checkAccessCode(req.headers.get("x-access-code"))) return { ok: false, res: fail("접속 코드가 올바르지 않아요.", 403) };
  const userId = await getUserIdFromAuthHeader(req.headers.get("authorization"));
  if (!userId) return { ok: false, res: fail("로그인이 필요해요.", 401, "login_required") };
  return { ok: true, userId };
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
