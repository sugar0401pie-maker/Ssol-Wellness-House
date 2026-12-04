import type { Metadata } from "next";
import Link from "next/link";
import { ABOUT_SAL_SEO } from "@/lib/seo";
import { notFound, redirect } from "next/navigation";
import { uiCopy, salMeaning } from "@/lib/engine";
import { safeNext } from "@/lib/validate";
import { isTestSlug, slugFromPath, testName, KAKAO_SHARE_FILE, KAKAO_SHARE_SIZE } from "@/lib/tests";
import { SAL_INTRO_PAGES } from "@/lib/salIntroPages";
import { salIntroSentence } from "@/lib/salIntro";
import { aboutSalArt } from "@/lib/pageArt";
import StepArt from "@/components/flow/StepArt";
import TrackView from "@/components/events/TrackView";

// /about-sal/1 → /2 — 살 소개(설계 패키지 v1.18.0 문구, 대표님 2026-11-30: 3장 내용을 2장 밑에 붙여 2장으로). 장마다 자기 주소.
// ?next= 다 읽고 돌아갈 곳(생년월일 입력 또는 결과 1쪽), ?test= 마지막 장 '{테스트}에서 중점적으로 보는 것'에 쓸 테스트(없으면 next 주소로 짐작).
// 검색 결과 문구(대표님 2026-12-04, Bing 권고 대응): 장마다 lib/seo.ts의 ABOUT_SAL_SEO. 없는 장은 사이트 기본값.
export async function generateMetadata({ params }: { params: Promise<{ step: string }> }): Promise<Metadata> {
  const { step } = await params;
  const seo = /^\d+$/.test(step) ? ABOUT_SAL_SEO[Number(step)] : undefined;
  if (!seo) return {};
  const { title, description } = seo;
  const url = `/about-sal/${Number(step)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images: [{ url: KAKAO_SHARE_FILE.total, ...KAKAO_SHARE_SIZE }] },
    twitter: { card: "summary_large_image", title, description, images: [KAKAO_SHARE_FILE.total] },
  };
}

export default async function AboutSalStep({
  params,
  searchParams,
}: {
  params: Promise<{ step: string }>;
  searchParams: Promise<{ next?: string; test?: string }>;
}) {
  const { step } = await params;
  const { next, test } = await searchParams;
  const n = Number(step);
  // 예전 3장 주소는 2장으로(대표님 2026-11-30: 3장 내용을 2장 밑에 붙임)
  if (n > SAL_INTRO_PAGES.length && n <= 3) {
    const q = new URLSearchParams();
    if (next) q.set("next", next);
    if (test) q.set("test", test);
    redirect(`/about-sal/${SAL_INTRO_PAGES.length}?${q.toString()}`);
  }
  const page = SAL_INTRO_PAGES[n - 1];
  if (!Number.isInteger(n) || !page) notFound();

  const to = safeNext(next, "/");
  const slug = test && isTestSlug(test) ? test : slugFromPath(to);
  const name = testName(slug);
  const toResult = to.startsWith("/result/");
  const isLast = n === SAL_INTRO_PAGES.length;
  const q = `?next=${encodeURIComponent(to)}&test=${slug}`;
  const href = isLast ? to : `/about-sal/${n + 1}${q}`;
  const button = isLast && toResult ? uiCopy().sal_intro.back_to_result : page.button;
  const focus = page.focus_by_test?.[name];

  return (
    <>
      <TrackView name="about_sal_view" props={{ step: n }} test={slug} once={`about_sal_${slug}_${n}`} />
      <StepArt src={aboutSalArt(n)} />
      <div className="pg">
        <h2>{page.title.replace("{test}", name)}</h2>
        {page.blocks?.map((b) => (
          <div key={b.h}>
            <h3>{b.h}</h3>
            <p>{b.p}</p>
            {/* 대표적인 살(대표님 2026-11-30): '살' 설명 바로 아래 줄글로 몇 개만 */}
            {b.h.startsWith("살은") && <p>{salIntroSentence(salMeaning())}</p>}
          </div>
        ))}
        {focus && (
          <div>
            {page.focus_title && <h3>{page.focus_title.replace("{test}", name)}</h3>}
            <p>{focus}</p>
          </div>
        )}
        {page.closing && (
          <div>
            <h3>{page.closing.h}</h3>
            <p>{page.closing.p}</p>
          </div>
        )}
        {isLast && page.ready && <p className="ready-line">{page.ready}</p>}
        <Link className="btn" href={href} style={{ textAlign: "center", textDecoration: "none" }}>
          {button}
        </Link>
      </div>
    </>
  );
}
