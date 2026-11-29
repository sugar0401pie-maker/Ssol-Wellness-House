import Link from "next/link";
import type { Metadata } from "next";
import { uiCopy, fill } from "@/lib/engine";
import { countResults } from "@/lib/store";
import { slugFrom } from "@/lib/route";
import { flowPath } from "@/lib/tests";
import { STORY_ART, HERO_ROTATE } from "@/lib/story";
import HeroRotator from "@/components/flow/HeroRotator";
import StoryHero from "@/components/flow/StoryHero";
import PageFoot from "@/components/common/PageFoot";

type P = { params: Promise<{ type: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, name } = await slugFrom(params);
  const t = uiCopy().tests[name];
  return { title: `${t.title} | 쏠 웰니스 하우스`, description: t.sub, alternates: { canonical: flowPath(slug) } };
}

// 테스트 첫 화면(owner 2026-11-28): / = 종합사주, /love · /career · /money = 각 테스트. 네 곳 모두 같은 모양.
// 타로 첫 화면과 같은 구성(ui_copy.intro.rule — 그림 + 참여자 수 + 두 버튼) + 맨 아래 로그인/로그아웃 · 약관 · 사업자 정보.
// 그림은 그 테스트의 스토리형 그림(제목 글자가 그림 안에 있어 제목은 화면 읽기용으로만 둔다).
// [사주 보기]는 로그인 화면을 거쳐 닉네임으로(로그인해야 테스트를 시작 — 타로와 같음).
export default async function IntroPage({ params }: P) {
  const { slug, name } = await slugFrom(params);
  const c = uiCopy();
  const t = c.tests[name];
  const count = await countResults();
  // 로그인돼 있으면 바로 닉네임 화면으로, 아니면 닉네임 화면이 로그인으로 보낸다(RequireLogin) — owner 2026-11-29
  const start = flowPath(slug, "welcome");
  return (
    <>
      <h1 className="sr-only">{t.title}</h1>
      {HERO_ROTATE[slug] ? (
        <>
          {/* 종합사주·연애운·재물운: 그림이 돌아가고(4:5라 버튼을 그림 아래에 둔다) */}
          <HeroRotator images={HERO_ROTATE[slug]} alt={t.title} />
          <div className="pg center hero-cta">
            <Link className="btn" href={start} style={{ textDecoration: "none", textAlign: "center" }}>
              {c.intro.button}
            </Link>
            <Link className="btn ghost" href="/results" style={{ textDecoration: "none", textAlign: "center", background: "#fff" }}>
              {c.intro.button_results}
            </Link>
          </div>
        </>
      ) : (
      <div className="story-wrap">
        <StoryHero images={STORY_ART[slug]} alt={t.title} />
        {/* 두 버튼은 그림 아래쪽에 얹어 첫 화면에서 바로 보이게(타로 첫 화면처럼) */}
        <div className="story-cta">
          <Link className="btn" href={start} style={{ textDecoration: "none", textAlign: "center" }}>
            {c.intro.button}
          </Link>
          <Link className="btn ghost" href="/results" style={{ textDecoration: "none", textAlign: "center", background: "#fff" }}>
            {c.intro.button_results}
          </Link>
        </div>
      </div>
      )}
      <div className="pg center intro-actions">
        <p className="sub">{t.sub}</p>
        <p>{t.hero_line}</p>
        {count >= 300 && <p className="sub">{fill(c.intro.participants, { count: count.toLocaleString("ko-KR") })}</p>}
      </div>
      <PageFoot />
    </>
  );
}
