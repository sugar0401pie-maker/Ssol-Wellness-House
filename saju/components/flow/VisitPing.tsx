"use client";
import { useEffect } from "react";
import type { TestSlug } from "@/lib/tests";
import { captureUtm, pingCount } from "@/lib/admin/ping";

// 테스트 첫 화면 방문 수 + 광고 주소의 utm 보관(대표님 2026-12-03, 관리자 화면). 화면에는 아무것도 그리지 않는다.
export default function VisitPing({ slug }: { slug: TestSlug }) {
  useEffect(() => {
    captureUtm();
    pingCount(slug, "visit");
  }, [slug]);
  return null;
}
