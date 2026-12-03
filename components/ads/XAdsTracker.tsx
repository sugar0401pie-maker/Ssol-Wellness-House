"use client";

import { useEffect } from "react";
import { rememberTwclid, reportXLanding } from "@/lib/ads/xAds";

// 모든 화면: 주소의 X 광고 클릭 번호를 기억. landing이면(첫 화면 "/") 랜딩페이지 접속 이벤트도 보낸다.
export default function XAdsTracker({ landing = false }: { landing?: boolean }) {
  useEffect(() => {
    rememberTwclid();
    if (landing) reportXLanding();
  }, [landing]);
  return null;
}
