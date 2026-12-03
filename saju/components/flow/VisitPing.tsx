"use client";
import { useEffect } from "react";
import type { TestSlug } from "@/lib/tests";
import { captureUtm, pingCount } from "@/lib/admin/ping";
import { firstTime, track } from "@/lib/events/track";
import { referrerKind } from "@/lib/events/spec";

// 테스트 첫 화면 방문 수 + 광고 주소의 utm 보관(대표님 2026-12-03, 관리자 화면). 화면에는 아무것도 그리지 않는다.
export default function VisitPing({ slug }: { slug: TestSlug }) {
  useEffect(() => {
    captureUtm();
    pingCount(slug, "visit");
    // 이벤트 기록(개발 요청서 ②): 첫 화면 — 들어온 곳은 큰 이름만(주소 전체는 남기지 않음)
    if (firstTime(`landing_${slug}`)) track("landing_view", { referrer: referrerKind(document.referrer, window.location.hostname) }, { test: slug });
  }, [slug]);
  return null;
}
