"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getRealSession } from "@/lib/supabase/browser";
import { signInWithOAuth } from "@/lib/supabase/authClient";

// 첫 화면 버튼(owner 2026-11-29): 맨 위 [카카오로 5초만에 로그인하기] — 누르면 바로 카카오 로그인 화면으로,
// 로그인을 마치면 닉네임 화면으로 돌아온다(이미 로그인돼 있으면 카카오를 거치지 않고 바로 닉네임 화면).
// 그 밑에 [이메일로 로그인하기][이전 결과 보기] 두 칸.
export default function IntroButtons({ start }: { start: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function kakao() {
    setBusy(true);
    setErr("");
    if (await getRealSession()) return router.push(start);
    const back = `${window.location.origin}/login?via=oauth&next=${encodeURIComponent(start)}`;
    const r = await signInWithOAuth("kakao", back);
    if (!r.ok) {
      setErr(r.error ?? "카카오 로그인을 열지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <div className="intro-btns">
      <button type="button" className="btn kakao-start" onClick={() => void kakao()} disabled={busy}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#191919" d="M12 3C6.48 3 2 6.58 2 11c0 2.85 1.86 5.35 4.67 6.77l-.95 3.48c-.08.3.26.54.52.37l4.15-2.75c.53.07 1.07.11 1.61.11 5.52 0 10-3.58 10-8S17.52 3 12 3z" />
        </svg>
        카카오로 5초만에 로그인하기
      </button>
      <div className="intro-two">
        <Link className="btn ghost" href={`/login?mode=email&next=${encodeURIComponent(start)}`}>
          이메일로 로그인하기
        </Link>
        <Link className="btn ghost" href="/results">
          이전 결과 보기
        </Link>
      </div>
      {err && <p className="err">{err}</p>}
    </div>
  );
}
