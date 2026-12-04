import type { Metadata } from "next";
import { uiCopy, fill } from "@/lib/engine";
import { countResults } from "@/lib/store";
import { slugFrom } from "@/lib/route";
import { flowPath, KAKAO_SHARE_FILE, KAKAO_SHARE_SIZE } from "@/lib/tests";
import { STORY_ART, HERO_ROTATE, HERO_TALL } from "@/lib/story";
import HeroRotator from "@/components/flow/HeroRotator";
import IntroButtons from "@/components/flow/IntroButtons";
import PageFoot from "@/components/common/PageFoot";
import VisitPing from "@/components/flow/VisitPing";
import { seoDescription, seoTitle } from "@/lib/seo";

type P = { params: Promise<{ type: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await slugFrom(params);
  const img = KAKAO_SHARE_FILE[slug];
  // 검색 결과 문구(대표님 2026-12-04): lib/seo.ts
  const title = seoTitle(slug);
  const description = seoDescription(slug);
  return {
    title,
    description,
    alternates: { canonical: flowPath(slug) },
    // 링크 미리보기 그림 = 이 테스트의 공유 배너(대표님 2026-12-02)
    openGraph: { title, description, url: flowPath(slug), images: [{ url: img, ...KAKAO_SHARE_SIZE }] },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}

// 테스트 첫 화면(owner 2026-11-28): / = 종합사주, /love · /career · /money = 각 테스트. 네 곳 모두 같은 모양.
// 그림(1.5초마다 돌아감, 제목 글자가 그림 안에 있어 제목은 화면 읽기용) 아래쪽에 겹쳐 [카카오로 5초만에 로그인하기] +
// [이메일로 로그인하기][이전 결과 보기] → 그림 밑에 참여자 수(300명 이상일 때) → 맨 아래 로그인/로그아웃 · 약관 · 사업자 정보.
// 그림 밑 설명 두 줄(sub·hero_line)은 owner 2026-11-29 요청으로 뺐다.
export default async function IntroPage({ params }: P) {
  const { slug, name } = await slugFrom(params);
  const c = uiCopy();
  const t = c.tests[name];
  const count = await countResults();
  // 로그인한 뒤 가는 곳 = 닉네임 화면(로그인 안 된 채 열면 RequireLogin이 로그인으로 보낸다)
  const start = flowPath(slug, "welcome");
  return (
    <>
      <h1 className="sr-only">{t.title}</h1>
      <VisitPing slug={slug} />
      {/* 네 테스트 모두 그림이 1.5초마다 돌아가고(lib/story.ts HERO_ROTATE), 버튼은 그림 아래쪽에 겹쳐 둔다(owner 2026-11-29) */}
      <div className="hero-wrap">
        <HeroRotator images={HERO_ROTATE[slug] ?? STORY_ART[slug]} alt={t.title} tall={HERO_TALL[slug]} />
        <div className="hero-over">
          <IntroButtons start={start} />
        </div>
      </div>
      {count >= 300 && (
        <div className="pg hero-cta">
          <p className="sub center">{fill(c.intro.participants, { count: count.toLocaleString("ko-KR") })}</p>
        </div>
      )}
      <PageFoot />
    </>
  );
}
