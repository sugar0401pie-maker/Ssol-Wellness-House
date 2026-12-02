import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import { SHARE_IMAGES, SITE_URL } from "@/lib/seo/paths";
import type { FeaturePage } from "@/lib/about/features";
import MoreLinks from "./MoreLinks";
import { ButtonLink, FaqItem, H2, P } from "./ui";

// 로그인 전 기능 소개 페이지(/about/challenge · lantern · soundbath, 대표님 2026-11-30). 원본이 따로 없어서 canonical은 자기 주소이고 사이트맵에 올린다.
// 본문·FAQ는 서버가 처음부터 글자로 내려보낸다(자바스크립트 불필요). 실제 기능 화면(/challenge 등)은 로그인 뒤라 robots로 막혀 있다.
export function featureMetadata(page: FeaturePage): Metadata {
  const url = `${SITE_URL}${page.path}`;
  const image = SHARE_IMAGES[page.share];
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: url },
    openGraph: { title: page.title, description: page.description, url, siteName: "쏠 웰니스 하우스", locale: "ko_KR", type: "website", images: [image] },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: [image.url] },
  };
}

export default function FeatureAboutPage({ page }: { page: FeaturePage }) {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <div className="min-h-dvh bg-background px-5 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-[13px] text-slate-500">
          ← 쏘웰라 AI 홈
        </Link>
        <p className="mt-4 text-[12px] font-medium text-navy">쏘웰라 AI · {page.name}</p>
        <h1 className="mt-1 font-serif text-[24px] font-bold leading-8 text-foreground">{page.h1}</h1>
        <p className="mt-3 text-[15px] font-medium leading-6 text-foreground">{page.tagline}</p>
        <P>{page.lead}</P>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/signup">{page.cta}</ButtonLink>
          <ButtonLink href={`/login?next=${encodeURIComponent(page.appPath)}`} variant="secondary">
            로그인하고 바로 가기
          </ButtonLink>
        </div>

        {page.sections.map((s) => (
          <section key={s.title}>
            <H2>{s.title}</H2>
            {s.paragraphs?.map((t) => <P key={t}>{t}</P>)}
            {s.bullets && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-6 text-slate-600">
                {s.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <H2>자주 묻는 질문</H2>
        <div className="mt-3 space-y-2">
          {page.faq.map((f) => (
            <FaqItem key={f.q} q={f.q} a={f.a} />
          ))}
        </div>

        <H2>쏘웰라 AI는</H2>
        <P>
          쏠 웰니스 하우스가 만든 AI 심리상담이에요. 상담심리 전문가가 설계·검수했고, 마음이 쓰이는 고민을 대화로 정리하고 오늘 할 수 있는 작은 실천까지 이어 줘요. 가입하면 3일 무료로 써 볼 수 있어요.
        </P>
        <p className="mt-3">
          <Link href="/about" className="text-[14px] font-medium text-navy underline underline-offset-2">
            쏘웰라 AI 자세히 보기 →
          </Link>
        </p>

        <MoreLinks current={page.key} />

        <div className="mt-10 border-t border-line pt-8 text-center">
          <ButtonLink href="/signup">{page.cta}</ButtonLink>
        </div>
        <SiteFooter />
      </div>
    </div>
  );
}
