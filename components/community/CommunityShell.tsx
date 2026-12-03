import Image from "next/image";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";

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
          {/* 대표님 12-03: 링크 없이 쏠마을 소개 한 줄만, 작게(쏠 웰니스 하우스 사이트는 아래 "by 쏠 웰니스 하우스"로 감) */}
          <p className="mt-6 text-center text-[11px] leading-5 text-night-dim">쏠마을은 프로 갓생러들의 비밀, 쏘웰라 AI에서 운영하는 일상고민 커뮤니티예요.</p>
          <SiteFooter />
        </div>
      </div>
    </div>
  );
}
