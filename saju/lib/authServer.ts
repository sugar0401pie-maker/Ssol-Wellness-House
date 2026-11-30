import "server-only";
import { userFromToken, userIdFromToken } from "./store";
import { isMaster } from "./master";

// 요청의 로그인 사용자(Authorization: Bearer <Supabase 접근 토큰>). 없거나 확인 실패면 null.
// 개발용 예외: Supabase 키가 아예 없는 로컬에서는 로그인을 쓸 수 없으므로 "dev-local" 사용자로 본다(Vercel에서는 절대 아님).
export async function requestUserId(req: Request): Promise<string | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.VERCEL) return "dev-local";
  return token ? userIdFromToken(token) : null;
}

/** 요청한 사람이 마스터 계정인지(결제 없이 열기). 로그인 안 됐거나 확인 실패면 false. */
export async function requestIsMaster(req: Request): Promise<boolean> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  return token ? isMaster(await userFromToken(token)) : false;
}
