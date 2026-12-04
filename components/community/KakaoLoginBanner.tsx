"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getAccessToken } from "@/lib/supabase/browser";
import { signInWithOAuth } from "@/lib/supabase/authClient";
import { authPathFor } from "@/lib/auth/authPaths";

// 쏠마을 카카오 로그인 배너(대표님 2026-12-04, 그림 1200×400 "지금 바로 쏠마을에서 당신의 고민을 나눠보세요. 카카오 로그인하기").
// 글 화면 맨 아래(예전 쏘웰라 AI·작심삼일 슬림 배너 자리)와 목록 맨 아래(검색창 밑)에 보인다.
// 누르면 바로 카카오 로그인 화면으로 가고, 로그인하면 보던 쏠마을 화면으로 돌아온다(Supabase 허용 주소에 없으면 첫 화면으로).
// 이미 로그인했으면 카카오로 다시 보내지 않고 글쓰기 화면으로 간다.
export default function KakaoLoginBanner() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    if (busy) return;
    setBusy(true);
    const token = await getAccessToken().catch(() => null);
    if (token) {
      router.push("/community/write");
      return;
    }
    const back = window.location.pathname + window.location.search;
    const r = await signInWithOAuth("kakao", back);
    if (!r.ok) {
      setBusy(false);
      router.push(authPathFor("signin", back)); // 카카오 로그인을 못 열면 로그인 화면으로
    }
  }
  return (
    <div className="mx-5 mt-6">
      <button type="button" onClick={go} disabled={busy} aria-label="지금 바로 쏠마을에서 당신의 고민을 나눠보세요. 카카오 로그인하기" className="block w-full overflow-hidden rounded-2xl">
        <Image src="/community/banner-kakao-login.webp" alt="지금 바로 쏠마을에서 당신의 고민을 나눠보세요. 카카오 로그인하기" width={1200} height={400} className="h-auto w-full" sizes="(max-width: 448px) 100vw, 448px" />
      </button>
    </div>
  );
}
