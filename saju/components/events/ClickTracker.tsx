"use client";
import { useEffect } from "react";
import { firstTime, track } from "@/lib/events/track";
import { isEventName, type EventProps } from "@/lib/events/spec";
import { isTestSlug } from "@/lib/tests";

// 사이트 전체에 하나(app/layout.tsx). 두 가지를 한다(개발 요청서 ②):
// ① data-ev="이벤트 이름"이 붙은 링크·버튼을 누르면 기록(서버가 그린 링크에도 붙일 수 있게 — 누름은 막지 않는다).
//    data-ev-props='{"page_key":"p10"}' · data-ev-test="love" · data-ev-paid="true" · data-ev-rid="결과 번호"
// ② 공유 링크(utm_source=share)로 들어왔으면 방문마다 한 번 share_landing.
export default function ClickTracker() {
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get("utm_source") === "share" && firstTime("share_landing")) {
        track("share_landing", { utm_medium: p.get("utm_medium") ?? "", utm_campaign: p.get("utm_campaign") ?? "", utm_content: p.get("utm_content") ?? "" });
      }
    } catch {
      /* 무시 */
    }
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-ev]") as HTMLElement | null;
      if (!el) return;
      const name = el.dataset.ev;
      if (!isEventName(name)) return;
      let props: EventProps = {};
      try {
        props = el.dataset.evProps ? (JSON.parse(el.dataset.evProps) as EventProps) : {};
      } catch {
        props = {};
      }
      const t = el.dataset.evTest ?? "";
      track(name, props, {
        test: isTestSlug(t) ? t : null,
        paid: el.dataset.evPaid === "true" ? true : el.dataset.evPaid === "false" ? false : undefined,
        resultId: el.dataset.evRid || undefined,
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
