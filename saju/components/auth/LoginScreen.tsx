"use client";

// 로그인 화면(/login?next=…) — 쏠 타로 하우스 LoginScreen과 같은 구성(owner 2026-11-28 "로그인은 테스트 전에, 타로처럼"):
// 제목 → 안내말 → 안내 그림 → [5초만에 빠르게 카카오로 시작하기][네이버로 시작하기][이메일로 시작하기] → '아직 계정이 없으신가요? 회원가입하기'.
// 이미 로그인돼 있으면(쏘웰라·디저트·아스트로·타로에서 로그인한 경우 포함) 묻지 않고 바로 가려던 화면으로 넘어간다
// (owner 2026-11-29 "로그인 되어있으면 확인하지 말고 바로 사주보는 화면으로"). 다른 계정으로 바꾸려면 화면 아래 '로그아웃'.
// 문구는 타로 로그인 화면에서 '타로' → '사주'.
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AuthStep from "./AuthStep";
import { safeNext } from "@/lib/validate";
import { oauthErrorFromUrl } from "@/lib/auth/oauthError";
import { getRealSession } from "@/lib/supabase/browser";

export default function LoginScreen({ art }: { art: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/");
  const goNext = useCallback(() => router.replace(next), [router, next]);

  // 세션 확인이 끝나기 전에는 로그인 폼(AuthStep)을 그리지 않는다(로그인돼 있으면 폼 없이 바로 넘어가게).
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    void getRealSession().then((s) => {
      if (s) return goNext();
      setChecked(true);
    });
  }, [goNext]);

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
          onSignedIn={goNext}
          art={artEl}
        />
      )}
    </div>
  );
}
