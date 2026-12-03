"use client";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { firstTime, secSinceResultStart, track } from "@/lib/events/track";

// X 전환: 유료 리포트 결제(대표님 2026-12-03, 이벤트 tw-rlp5b-rlp5c). 카카오페이 승인이 서버에서 확인된 바로 그 순간에만
// 결제 완료 화면이 결과 주소에 주문 번호(xp)·금액(xa)을 붙여 보낸다(app/checkout/[id]/success) — 새로고침·마스터 무료 열람에는 안 붙음.
// 같은 주문은 브라우저에서 한 번만 보내고(conversion_id = 주문 번호라 X도 한 번으로 셈), 보낸 뒤 주소에서 그 값을 지운다.
// 고민 글·닉네임·생년월일은 보내지 않는다.
export const X_PURCHASE_EVENT = "tw-rlp5b-rlp5c";
type Twq = (cmd: "event", id: string, params: Record<string, string | number>) => void;

export default function XPurchase() {
  const sp = useSearchParams();
  const router = useRouter();
  const orderId = sp.get("xp");
  const amount = Number(sp.get("xa"));
  useEffect(() => {
    if (!orderId || !/^[\w-]{1,100}$/.test(orderId)) return;
    const send = (tries: number) => {
      const twq = (window as unknown as { twq?: Twq }).twq;
      // 픽셀(afterInteractive)이 아직 안 붙었으면 잠깐 뒤에 다시(최대 5초)
      if (typeof twq !== "function") return void (tries < 10 && setTimeout(() => send(tries + 1), 500));
      const k = `saju_x_purchase_${orderId}`;
      try {
        if (window.sessionStorage.getItem(k)) return;
        window.sessionStorage.setItem(k, "1");
      } catch {}
      try {
        twq("event", X_PURCHASE_EVENT, amount > 0 ? { value: amount, currency: "KRW", conversion_id: orderId } : { conversion_id: orderId });
      } catch {}
    };
    send(0);
    // 이벤트 기록(개발 요청서 ②): 결제 완료 — 금액과 결과 1쪽을 본 뒤 몇 초 걸렸는지(같은 주문은 한 번)
    if (firstTime(`pay_success_${orderId}`)) {
      const rid = window.location.pathname.split("/")[2] ?? "";
      const sec = secSinceResultStart(rid);
      track("pay_success", { price: amount > 0 ? amount : 0, ...(sec !== null ? { sec_from_result: sec } : {}) }, { paid: true, resultId: rid });
    }
    const u = new URL(window.location.href);
    u.searchParams.delete("xp");
    u.searchParams.delete("xa");
    router.replace(u.pathname + u.search, { scroll: false });
  }, [orderId, amount, router]);
  return null;
}
