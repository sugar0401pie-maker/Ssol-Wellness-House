import { Suspense } from "react";
import LoginScreen from "@/components/auth/LoginScreen";
import PageFoot from "@/components/common/PageFoot";
import { artFor } from "@/lib/pageArt";
import { slugFromPath } from "@/lib/tests";
import { safeNext } from "@/lib/validate";

// /login?next=… — 로그인(쏘웰라·디저트·아스트로·타로와 같은 계정). 테스트는 로그인해야 시작한다(owner 2026-11-28, 타로와 같음).
// 안내 그림은 정사각(피드형) 그림 — 다른 화면처럼 초안 그림 중 무작위(대표님 2026-11-30: 스토리형 대신 정사각).
export const metadata = { title: "로그인 | 쏠 웰니스 하우스", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const art = artFor(slugFromPath(safeNext(next, "/")), "login");
  return (
    <>
      <Suspense fallback={null}>
        <LoginScreen art={art} />
      </Suspense>
      <PageFoot />
    </>
  );
}
