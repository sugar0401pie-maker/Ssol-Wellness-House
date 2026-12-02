import Image from "next/image";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import HomeIntro from "@/components/about/HomeIntro";
import { lanternPeriod } from "@/lib/lantern/config";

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
          <SiteFooter />
          {/* 대표님 12-02: 첫 화면처럼 맨 아래에 접힌 "쏘웰라 AI 알아보기"(소개·자주 묻는 질문, 검색엔진도 글자로 읽음) */}
          <HomeIntro lanternEnd={lanternPeriod(process.env as { SW_LANTERN_START?: string; SW_LANTERN_END?: string }).end} />
        </div>
      </div>
    </div>
  );
}
