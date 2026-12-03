"use client";

// 로그인 화면(/login?next=…) — 쏠 타로 하우스 LoginScreen과 같은 구성(owner 2026-11-28 "로그인은 테스트 전에, 타로처럼"):
// 제목 → 안내말 → 안내 그림 → [5초만에 빠르게 카카오로 시작하기][네이버로 시작하기][이메일로 시작하기] → '아직 계정이 없으신가요? 회원가입하기'.
// 이미 로그인돼 있으면(쏘웰라·디저트·아스트로·타로에서 로그인한 경우 포함) 묻지 않고 바로 가려던 화면으로 넘어간다
// (owner 2026-11-29 "로그인 되어있으면 확인하지 말고 바로 사주보는 화면으로"). 다른 계정으로 바꾸려면 화면 아래 '로그아웃'.
// 문구는 타로 로그인 화면에서 '타로' → '사주'.
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AuthStep from "./AuthStep";
import { safeNext } from "@/lib/validate";
import { oauthErrorFromUrl } from "@/lib/auth/oauthError";
import { getRealSession } from "@/lib/supabase/browser";
import { firstTime, track } from "@/lib/events/track";
import { loginMethod } from "@/lib/events/spec";
import { slugFromPath } from "@/lib/tests";
import type { Session } from "@supabase/supabase-js";

const IDLE_MS = 30_000;

/** 이벤트 기록(개발 요청서 ②): 로그인이 끝났을 때 — 수단과 이번에 새로 가입했는지(계정을 만든 지 10분 안). */
function trackLoginSuccess(s: Session | null, test: ReturnType<typeof slugFromPath>) {
  if (!s || !firstTime(`login_success_${s.user.id}`)) return;
  const m = loginMethod((s.user.app_metadata as { provider?: string } | undefined)?.provider);
  const created = Date.parse(s.user.created_at ?? "");
  track("login_success", { method: m === "none" ? "other" : m, is_new: Number.isFinite(created) && Date.now() - created < 10 * 60_000 }, { test });
}

export default function LoginScreen({ art }: { art: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/");
  const goNext = useCallback(() => router.replace(next), [router, next]);
  const test = slugFromPath(next);
  const done = useRef(false); // 로그인까지 갔으면 '떠남'으로 세지 않는다
  const tried = useRef(false); // 로그인 버튼을 눌렀으면(카카오·네이버 창으로 떠나는 경우) '떠남'으로 세지 않는다
  const signedIn = useCallback(() => {
    done.current = true;
    void getRealSession().then((s) => trackLoginSuccess(s, test));
    goNext();
  }, [goNext, test]);

  // 세션 확인이 끝나기 전에는 로그인 폼(AuthStep)을 그리지 않는다(로그인돼 있으면 폼 없이 바로 넘어가게).
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    void getRealSession().then((s) => {
      if (s) {
        // 카카오·네이버 로그인에서 돌아온 경우만 '로그인 완료'(이미 로그인돼 있던 사람은 세지 않는다)
        if (params.get("via") === "oauth") trackLoginSuccess(s, test);
        return goNext();
      }
      setChecked(true);
    });
  }, [goNext, params, test]);

  // 로그인 화면이 보였을 때 · 떠났을 때(닫기·뒤로 = close, 30초 넘게 아무것도 안 함 = idle) — 떠남은 한 번만
  useEffect(() => {
    if (!checked) return;
    track("login_view", {}, { test });
    const leave = (reason: "close" | "idle") => {
      if (done.current || tried.current) return;
      done.current = true;
      track("login_leave", { reason }, { test });
    };
    let idle = window.setTimeout(() => leave("idle"), IDLE_MS);
    const touch = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".auth button")) tried.current = true;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => leave("idle"), IDLE_MS);
    };
    const onHide = () => leave("close");
    document.addEventListener("pointerdown", touch, true);
    document.addEventListener("keydown", touch, true);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.clearTimeout(idle);
      document.removeEventListener("pointerdown", touch, true);
      document.removeEventListener("keydown", touch, true);
      window.removeEventListener("pagehide", onHide);
      leave("close");
    };
  }, [checked, test]);

  const oauthReason = oauthErrorFromUrl({ search: `?${params.toString()}`, hash: "" });
  const isResults = next.startsWith("/results") || next.startsWith("/result/");
  const title = isResults ? "로그인하고\n내 결과를 다시 볼까요?" : "빠르게 로그인하고\n내 사주를 확인해볼까요?";
  const subtitle = "결과는 내 계정에 저장돼서 언제든 다시 볼 수 있어요.";
  // eslint-disable-next-line @next/next/no-img-element
  const artEl = <img className="guide-art sq" src={art} alt="" />;

  return (
    <div className="auth">
      <Link href="/" className="back">
        ← 처음으로
      </Link>
      {!checked ? null : (
        <AuthStep
          title={title}
          subtitle={subtitle}
          start
          initialMode={params.get("mode") === "signup" ? "signup" : "signin"}
          initialEmailOpen={params.get("mode") === "email"}
          oauthRedirect={typeof window !== "undefined" ? `${window.location.origin}/login?via=oauth&next=${encodeURIComponent(next)}` : undefined}
          initialError={oauthReason}
          onSignedIn={signedIn}
          art={artEl}
        />
      )}
    </div>
  );
}
