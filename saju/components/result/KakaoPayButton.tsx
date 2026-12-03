"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authFetch } from "@/components/auth/authFetch";
import { track } from "@/lib/events/track";
import { isTestSlug } from "@/lib/tests";

// 유료 쪽 결제 버튼(대표님 2026-11-30): 주문서(/checkout) 없이 누르면 바로 카카오페이 결제창.
// 카카오페이 노란 바탕(#FFEB00) + 검정 글자 + 카카오페이 표시(쏘웰라 결제 버튼과 같은 모양, 2026-11-18 대표님 지정).
// 금액은 서버가 정한다(/api/kakaopay/ready). 결제가 끝나면 카카오페이가 /checkout/{id}/success/{쪽}으로 돌려보내고,
// 서버가 승인·금액을 확인한 뒤에만 그 쪽이 열린다. 동의는 버튼 아래 안내로 갈음(쏘웰라와 같음).
export function KakaoPayMark() {
  return (
    <svg viewBox="0 0 56 24" aria-hidden="true" style={{ height: 18, width: "auto" }}>
      <path d="M11 3C5.5 3 1 6.5 1 10.8c0 2.8 1.9 5.2 4.7 6.6l-1 3.7c-.1.4.3.7.6.5l4.3-2.9c.5.1 1 .1 1.4.1 5.5 0 10-3.5 10-7.9S16.5 3 11 3z" fill="#191919" />
      <text x="25" y="17" fontFamily="Arial, Helvetica, sans-serif" fontSize="14" fontWeight="700" fill="#191919">pay</text>
    </svg>
  );
}

export default function KakaoPayButton({ id, page, label, pageKey = "", test = "" }: { id: string; page: number; label: string; pageKey?: string; test?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "wait" | "fail">("idle");
  const [msg, setMsg] = useState("");

  // 이벤트 기록(개발 요청서 ②): 결제 버튼 누름 · 카카오페이 결제창으로 넘어감(= 결제 화면) · 결제창을 열지 못함
  const ev = (name: "paywall_click" | "checkout_view" | "pay_fail", props: Record<string, string>) =>
    track(name, props, { test: isTestSlug(test) ? test : null, paid: false, resultId: id });
  async function pay() {
    ev("paywall_click", { page_key: pageKey });
    setState("wait");
    setMsg("");
    try {
      // 로그인 토큰을 붙여 보낸다 — 마스터 계정이면 서버가 결제 없이 연다
      const r = await authFetch("/api/kakaopay/ready", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, page }),
      });
      const j = await r.json();
      if (j.next) return router.replace(j.next); // 이미 결제된 결과
      if (!r.ok || typeof j.redirect !== "string") {
        setMsg(j.error || "카카오페이 결제창을 열지 못했어요. 다시 눌러 주세요.");
        ev("pay_fail", { reason: `ready_${r.status}` });
        return setState("fail");
      }
      ev("checkout_view", { page_key: pageKey });
      window.location.href = j.redirect; // 카카오페이 결제창(휴대폰은 모바일 화면, 컴퓨터는 PC 화면)
    } catch {
      setMsg("잠시 연결이 끊겼어요. 다시 눌러 주세요.");
      ev("pay_fail", { reason: "network" });
      setState("fail");
    }
  }

  return (
    <>
      <button type="button" className="btn kakaopay" onClick={pay} disabled={state === "wait"}>
        {state === "wait" ? (
          "카카오페이로 이동하고 있어요…"
        ) : (
          <>
            <KakaoPayMark />
            <span>{label}</span>
          </>
        )}
      </button>
      {msg && <p className="err">{msg}</p>}
      <p className="pay-terms">
        결제 시 쏠 웰니스 하우스{" "}
        <a href="/legal#terms" target="_blank" rel="noreferrer">
          이용약관
        </a>
        과{" "}
        <a href="/legal#privacy" target="_blank" rel="noreferrer">
          개인정보 처리방침
        </a>
        에 동의합니다.
      </p>
    </>
  );
}
