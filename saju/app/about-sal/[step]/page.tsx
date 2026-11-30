import Link from "next/link";
import { notFound } from "next/navigation";
import { uiCopy, salMeaning } from "@/lib/engine";
import { safeNext } from "@/lib/validate";
import { isTestSlug, slugFromPath, testName } from "@/lib/tests";
import { SAL_INTRO_PAGES } from "@/lib/salIntroPages";
import { salIntroLines } from "@/lib/salIntro";
import { aboutSalArt } from "@/lib/pageArt";
import StepArt from "@/components/flow/StepArt";

// /about-sal/1 → /2 → /3 — 살 소개 3장(설계 패키지 v1.18.0, 대표님 2026-11-30 "패키지대로 3장"). 장마다 자기 주소.
// ?next= 다 읽고 돌아갈 곳(생년월일 입력 또는 결과 1쪽), ?test= 3장 '{테스트}에서 중점적으로 보는 것'에 쓸 테스트(없으면 next 주소로 짐작).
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
      <StepArt src={aboutSalArt(n)} />
      <div className="pg">
        <h2>{page.title.replace("{test}", name)}</h2>
        {page.blocks?.map((b) => (
          <div key={b.h}>
            <h3>{b.h}</h3>
            <p>{b.p}</p>
            {/* 대표적인 살(대표님 2026-11-30): '살' 설명 바로 아래 '도화살(사람을 끄는 힘)' 형식 */}
            {b.h.startsWith("살은") && (
              <>
                <h3>대표적인 살</h3>
                <ul className="sal-list">
                  {salIntroLines(salMeaning()).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ))}
        {focus && <p>{focus}</p>}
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
