"use client";
// 관리자 화면 숫자 보내기(대표님 2026-12-03). 같은 탭에서는 테스트·단계마다 한 번만(sessionStorage).
// 광고 주소(utm_source 붙은 주소)로 들어오면 그 값을 브라우저에 30일 보관해 두고(쏠 타로와 같은 규칙), 숫자·결과에 같이 붙인다.
// 고민·이름·생년월일은 보내지 않는다. 저장소를 못 쓰거나 실패해도 조용히 넘어간다.
import type { TestSlug } from "@/lib/tests";
import { UTM_STORE_KEY, storedUtm, utmFromSearch, type Utm } from "./utm";

/** 주소에 utm이 있으면 보관(새 광고 주소면 바꿈). */
export function captureUtm(): void {
  try {
    const utm = utmFromSearch(window.location.search);
    if (utm) window.localStorage.setItem(UTM_STORE_KEY, JSON.stringify({ utm, at: Date.now() }));
  } catch {
    /* 저장소를 못 쓰는 브라우저 */
  }
}

/** 보관해 둔 광고 값(30일 안). */
export function currentUtm(): Utm | null {
  try {
    return storedUtm(window.localStorage.getItem(UTM_STORE_KEY));
  } catch {
    return null;
  }
}

export function pingCount(test: TestSlug, metric: "visit" | "started"): void {
  try {
    const k = `saju_count_${metric}_${test}`;
    if (window.sessionStorage.getItem(k)) return;
    window.sessionStorage.setItem(k, "1");
  } catch {
    return;
  }
  void fetch("/api/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ test, metric, utm: currentUtm() }), keepalive: true }).catch(() => {});
}
