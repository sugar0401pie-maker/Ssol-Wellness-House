"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// Meta 픽셀 — 2026-12-03 대표님. 기본 코드(app/layout.tsx)가 처음 연 화면의 PageView를 보낸다.
// 이 앱은 화면을 옮길 때 페이지를 새로 불러오지 않으므로(Next.js), 주소가 바뀔 때마다 PageView를 한 번 더 보낸다(처음 화면은 기본 코드가 이미 보냈으니 건너뜀).
type W = Window & { fbq?: (...args: unknown[]) => void };

export default function MetaPageView() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    (window as W).fbq?.("track", "PageView");
  }, [path]);
  return null;
}
