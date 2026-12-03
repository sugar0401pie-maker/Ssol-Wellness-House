import Image from "next/image";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import { MAIN_SITE_ABOUT_URL } from "@/lib/seo/paths";

// 쏠마을 화면 틀(로그인 없이 공개). 고민 타파 공개 게시판과 같은 밤하늘 분위기.
// "쏘웰라 AI와 이야기하기"는 채팅(/chat)으로 바로(대표님 2026-12-02) — 로그인 전이면 채팅 주소에서 로그인 화면이 뜨고, 로그인하면 그 자리에서 채팅.
export default function CommunityShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ssol-night min-h-dvh">
      <div className="mx-auto max-w-md">
        <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <Link href="/community" className="flex items-center gap-1.5">
            <Image src="/logo-mark.png" alt="" width={34} height={9} className="h-auto w-[34px] brightness-0 invert" />
            <span className="text-[14px] font-medium text-foreground">쏠마을</span>
          </Link>
          <Link href="/chat" className="rounded-full bg-night-amber px-3 py-1.5 text-[12.5px] font-bold text-night-on-amber">
            쏘웰라 AI와 이야기하기
          </Link>
        </header>
        {children}
        <div className="px-5 pb-8">
          {/* 2026-12-03(요청문 v1.1 4-1): 모든 쏠마을 페이지에 똑같이 붙던 "쏘웰라 AI 알아보기"(소개·FAQ)를 빼고 한 줄 + 링크만 —
              글 페이지가 글 내용보다 공통 소개가 길어 검색엔진이 비슷한 페이지로 볼 수 있어서. 사업자 정보(SiteFooter)는 그대로. */}
          <p className="mt-6 text-center text-[12px] leading-5 text-night-dim">
            쏘웰라 AI는 쏠 웰니스 하우스의 AI 심리상담 서비스예요.{" "}
            <a href={MAIN_SITE_ABOUT_URL} className="underline">쏘웰라 AI 자세한 소개 보기</a>
          </p>
          <SiteFooter />
        </div>
      </div>
    </div>
  );
}
