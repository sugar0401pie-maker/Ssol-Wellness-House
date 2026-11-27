import { Suspense } from "react";
import LoginScreen from "@/components/auth/LoginScreen";
import PageFoot from "@/components/common/PageFoot";
import { STORY_ART } from "@/lib/story";
import { slugFromPath } from "@/lib/tests";
import { safeNext } from "@/lib/validate";

// /login?next=… — 로그인(쏘웰라·디저트·아스트로·타로와 같은 계정). 테스트는 로그인해야 시작한다(owner 2026-11-28, 타로와 같음).
// 안내 그림은 들어가려던 테스트의 첫 화면 그림 중 첫 장.
export const metadata = { title: "로그인 | 쏠 웰니스 하우스", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const art = STORY_ART[slugFromPath(safeNext(next, "/"))][0];
  return (
    <>
      <Suspense fallback={null}>
        <LoginScreen art={art} />
      </Suspense>
      <PageFoot />
    </>
  );
}
