import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { SafetyAi } from "./safetyAiParse";

// 고민 글 AI 안전 분류 결과를 한 번만 받기(2026-11-30: 고민 제출 → 다시 묻기 → 계산마다 AI를 다시 불러 매번 2~4초씩 늦었음).
// 서버가 '이 고민 글(해시)의 AI 결과'에 서명해 화면에 돌려주고, 다음 단계는 같은 글이면 서명을 확인해 그 결과를 다시 쓴다.
// 서명이 없거나 틀리거나 글이 바뀌었거나 1시간이 지나면 AI를 다시 부른다(fail safe). 낱말 검사는 단계마다 늘 다시 한다.
// 토큰에는 고민 글 자체가 아니라 해시만 들어간다.
const TTL_MS = 60 * 60 * 1000;
const secret = () => process.env.SAFETY_TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.OPENAI_API_KEY || "";
const hashText = (text: string) => createHash("sha256").update(text).digest("base64url");
const mac = (body: string) => createHmac("sha256", `saju-safety:${secret()}`).update(body).digest("base64url");

export function signSafety(text: string, ai: SafetyAi | null): string | null {
  if (!secret()) return null;
  const body = Buffer.from(JSON.stringify({ h: hashText(text), ai, exp: Date.now() + TTL_MS })).toString("base64url");
  return `${body}.${mac(body)}`;
}

/** 맞는 서명이면 그때의 AI 결과(null = AI를 쓰지 않았음), 아니면 undefined(= AI를 다시 불러야 함). */
export function verifySafety(token: unknown, text: string): SafetyAi | null | undefined {
  if (typeof token !== "string" || !secret()) return undefined;
  const [body, sig] = token.split(".");
  if (!body || !sig) return undefined;
  const want = Buffer.from(mac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return undefined;
  try {
    const j = JSON.parse(Buffer.from(body, "base64url").toString()) as { h: string; ai: SafetyAi | null; exp: number };
    if (j.h !== hashText(text) || !(j.exp > Date.now())) return undefined;
    return j.ai ?? null;
  } catch {
    return undefined;
  }
}
