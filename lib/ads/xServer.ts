import "server-only";
import { buildConversionBody, X_PIXEL_ID, type XEventKind } from "@/lib/ads/xConversion";

// X 전환 API로 보내기(서버 전용). 토큰은 Vercel 환경 변수 X_PIXEL_TOKEN — 없으면 보내지 않는다(조용히 건너뜀).
// 결제·화면 흐름을 막지 않도록 5초 제한, 실패해도 기록만 남기고 넘어간다(전환 측정은 서비스에 필수가 아님).
const ENDPOINT = `https://ads-api.x.com/12/measurement/conversions/${X_PIXEL_ID}`;

export async function sendXConversion(p: { kind: XEventKind; twclid: string; conversionId: string; url?: string; value?: number }): Promise<boolean> {
  const token = process.env.X_PIXEL_TOKEN?.trim();
  if (!token) return false;
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Pixel-Token": token },
      body: JSON.stringify(buildConversionBody({ ...p, time: new Date() })),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.warn(`[x-ads] ${p.kind} 전환 보내기 실패: HTTP ${res.status}`);
    return res.ok;
  } catch (e) {
    console.warn(`[x-ads] ${p.kind} 전환 보내기 실패:`, e instanceof Error ? e.name : "unknown");
    return false;
  }
}
