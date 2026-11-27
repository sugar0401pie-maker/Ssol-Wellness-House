"use client";

// 로그인 화면(/login?next=…) — 쏠 타로 하우스 LoginScreen과 같은 구성(owner 2026-11-28 "로그인은 테스트 전에, 타로처럼"):
// 제목 → 안내말 → 안내 그림 → [5초만에 빠르게 카카오로 시작하기][네이버로 시작하기][이메일로 시작하기] → '아직 계정이 없으신가요? 회원가입하기'.
// 이미 로그인돼 있으면(쏘웰라·디저트·아스트로·타로에서 로그인한 경우 포함) '이 계정으로 계속할까요?'를 먼저 보여 준다.
// 카카오·네이버 로그인을 막 마치고 돌아온 경우(?via=oauth)만 바로 넘어간다. 문구는 타로 로그인 화면에서 '타로' → '사주'.
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AuthStep from "./AuthStep";
import { safeNext } from "@/lib/validate";
import { oauthErrorFromUrl } from "@/lib/auth/oauthError";
import { getRealSession } from "@/lib/supabase/browser";
import { signOut } from "@/lib/supabase/authClient";

export default function LoginScreen({ art }: { art: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/");
  const goNext = useCallback(() => router.replace(next), [router, next]);

  const justOAuth = params.get("via") === "oauth";
  // 세션 확인이 끝나기 전에는 로그인 폼(AuthStep)을 그리지 않는다 — AuthStep은 세션을 찾으면 곧바로 onSignedIn으로 넘겨 버리기 때문.
  const [checked, setChecked] = useState(false);
  const [account, setAccount] = useState<string | null>(null);
  useEffect(() => {
    void getRealSession().then((s) => {
      if (s && justOAuth) return goNext();
      if (s) setAccount(s.user.email ?? "");
      setChecked(true);
    });
  }, [goNext, justOAuth]);

  const oauthReason = oauthErrorFromUrl({ search: `?${params.toString()}`, hash: "" });
  const isResults = next.startsWith("/results") || next.startsWith("/result/");
  const title = isResults ? "로그인하고\n내 결과를 다시 볼까요?" : "빠르게 로그인하고\n내 사주를 확인해볼까요?";
  const subtitle = "결과는 내 계정에 저장돼서 언제든 다시 볼 수 있어요.";
  // eslint-disable-next-line @next/next/no-img-element
  const artEl = <img className="guide-art" src={art} alt="" />;

  return (
    <div className="auth">
      <Link href="/" className="back">
        ← 처음으로
      </Link>
      {!checked ? null : account !== null ? (
        <div className="flex flex-col gap-5">
          <h1 className="big whitespace-pre-line break-keep">{title}</h1>
          <p className="small whitespace-pre-line">{account ? `지금 ${account}\n계정으로 로그인되어 있어요.` : "지금 쏠 웰니스 하우스 계정으로\n로그인되어 있어요."}</p>
          {artEl}
          <button type="button" className="btn block" onClick={goNext}>
            이 계정으로 계속하기
          </button>
          <button type="button" className="linkish" onClick={() => void signOut().then(() => setAccount(null))}>
            다른 계정으로 로그인하기
          </button>
        </div>
      ) : (
        <AuthStep
          title={title}
          subtitle={subtitle}
          start
          initialMode={params.get("mode") === "signup" ? "signup" : "signin"}
          oauthRedirect={typeof window !== "undefined" ? `${window.location.origin}/login?via=oauth&next=${encodeURIComponent(next)}` : undefined}
          initialError={oauthReason}
          onSignedIn={goNext}
          art={artEl}
        />
      )}
    </div>
  );
}
