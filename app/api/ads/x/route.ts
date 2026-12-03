import { NextResponse } from "next/server";
import { after } from "next/server";
import { isValidConversionId, isValidTwclid, sourceUrl } from "@/lib/ads/xConversion";
import { sendXConversion } from "@/lib/ads/xServer";
import { SITE_URL } from "@/lib/seo/paths";

// X 광고 "랜딩페이지 접속" 전환(서버 쪽). 로그인 없이 부른다 — 받는 값은 클릭 번호·전환 id·화면 경로뿐이고 모양을 확인한다.
// 구매 전환은 여기서 받지 않는다(금액을 믿을 수 없어서) — 카카오페이 승인 API가 확인된 금액으로 직접 보낸다.
export const runtime = "nodejs";

// 같은 전환 id를 이 서버 인스턴스에서 두 번 보내지 않게(X도 conversion_id로 한 번만 센다).
const seen = new Set<string>();

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { twclid?: unknown; conversionId?: unknown; path?: unknown } | null;
  if (!b || !isValidTwclid(b.twclid) || !isValidConversionId(b.conversionId)) return NextResponse.json({ ok: false }, { status: 400 });
  if (seen.has(b.conversionId)) return NextResponse.json({ ok: true });
  if (seen.size > 5000) seen.clear();
  seen.add(b.conversionId);
  const twclid = b.twclid;
  const conversionId = b.conversionId;
  const url = sourceUrl(SITE_URL, b.path);
  after(() => sendXConversion({ kind: "landing", twclid, conversionId, url }));
  return NextResponse.json({ ok: true });
}
