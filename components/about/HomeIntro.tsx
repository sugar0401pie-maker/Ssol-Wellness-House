import Link from "next/link";
import * as C from "@/lib/about/content";
import { featurePages } from "@/lib/about/features";
import { TEST_PAGE_LIST } from "@/lib/about/testPages";
import { HOME_CRAWLER_INTRO } from "@/lib/seo/siteCopy";
import { FaqItem, LabeledList, Table } from "./ui";

// 첫 화면("/") 맨 아래의 접힌 소개(대표님 2026-11-30: "첫 페이지에서도 밑에다가 접힌걸로 숨겨가지고 소개가 나오면 좋겠어", 검색에 쏘웰라 전반이 잡히게).
// 서버 컴포넌트라 로그인 확인과 상관없이 첫 HTML에 글자로 들어간다. 접고 펼치기는 브라우저 기본 <details>(자바스크립트 없이 동작, 접힌 글도 검색엔진이 읽음).
// 새 문구는 만들지 않고 /about·기능 소개(lib/about/features.ts)에 이미 있는 글을 줄여 옮겼다.
function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-line bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <h3 className="text-[15px] font-semibold leading-5 text-foreground">{title}</h3>
        <span aria-hidden className="shrink-0 text-slate-400 transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="border-t border-line px-4 pb-4">{children}</div>
    </details>
  );
}

const p = "mt-3 text-[14px] leading-6 text-slate-600";
const more = "mt-3 inline-block text-[14px] font-medium text-navy underline underline-offset-2";

export default function HomeIntro({ lanternEnd }: { lanternEnd?: string }) {
  const features = featurePages(lanternEnd);
  return (
    // 2026-11-30 대표님 "너무 길어 — 전체를 한 번 더 접어서, 주소·연락처 밑에 같은 글꼴·크기로": 푸터와 같은 11px 한 줄을 눌러야 펼쳐진다.
    <details className="ssol-night group/intro mt-2 w-full text-center" style={{ background: "transparent" }}>
      <summary className="cursor-pointer list-none text-[11px] leading-5 text-slate-400 [&::-webkit-details-marker]:hidden">
        <span className="text-navy underline">쏘웰라 AI 알아보기</span>
        <span aria-hidden className="ml-1 inline-block text-navy transition-transform group-open/intro:rotate-180">
          ▾
        </span>
      </summary>
      <div className="pb-6 text-left">
        <div className="mt-3 space-y-2.5">
          <Fold title="쏘웰라 AI는 어떤 곳인가요?">
            {HOME_CRAWLER_INTRO.map((t) => (
              <p key={t} className={p}>
                {t}
              </p>
            ))}
            <LabeledList rows={C.AT_A_GLANCE} />
          </Fold>

          <Fold title="이런 고민을 이야기할 수 있어요">
            <p className={p}>{C.CONCERNS_INTRO}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-6 text-slate-600">
              {C.CONCERN_EXAMPLES.map(([tag, text]) => (
                <li key={text}>
                  <span className="font-medium text-foreground">{tag}</span> — {text}
                </li>
              ))}
            </ul>
            <p className={p}>{C.CONCERNS_OUTRO}</p>
          </Fold>

          <Fold title="대화는 이렇게 흘러가요">
            <p className={p}>{C.FLOW_INTRO}</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14px] leading-6 text-slate-600">
              {C.FLOW_STEPS.map(([lead, text]) => (
                <li key={lead}>
                  <span className="font-medium text-foreground">{lead}</span> — {text}
                </li>
              ))}
            </ol>
          </Fold>

          {features.map((f) => (
            <Fold key={f.key} title={f.h1}>
              <p className={`${p} font-medium text-foreground`}>{f.tagline}</p>
              <p className={p}>{f.lead}</p>
              <Link href={f.path} className={more}>
                {f.name} 자세히 보기 →
              </Link>
            </Fold>
          ))}

          <Fold title="고민 타파 게시판">
            <p className={p}>썸, 이직, 퇴사, 소비 습관처럼 자주 하는 고민을 정리한 가이드 글과, 일상의 고민을 받아 답장해 드리는 고민우체국이 있어요. 로그인 없이 읽을 수 있어요.</p>
            <Link href="/board" className={more}>
              고민 타파 보러 가기 →
            </Link>
          </Fold>

          <Fold title="마음 테스트로 먼저 알아보기">
            <p className={p}>회원가입 없이 해 볼 수 있는 테스트로 나를 먼저 알아보고, 그 결과를 쏘웰라 AI와의 대화로 이어 갈 수 있어요.</p>
            <ul className="mt-3 space-y-1.5 text-[14px] leading-6">
              {TEST_PAGE_LIST.map((t) => (
                <li key={t.slug}>
                  <Link href={`/about/${t.slug}`} className="font-medium text-navy underline underline-offset-2">
                    {t.name} 소개
                  </Link>
                </li>
              ))}
            </ul>
          </Fold>

          <Fold title="이용 방법과 요금">
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14px] leading-6 text-slate-600">
              {C.HOW_TO_USE.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            <p className="mt-4 text-[12px] font-medium text-navy">{C.PROMO_CAPTION}</p>
            <Table head={["기간", "가격", "참고"]} rows={C.PRICE_ROWS} />
          </Fold>

          <Fold title="자주 묻는 질문">
            <div className="mt-3 space-y-2">
              {C.FAQ.slice(0, 6).map((f) => (
                <FaqItem key={f.q} q={f.q} a={f.a} />
              ))}
            </div>
          </Fold>
        </div>

        <p className="mt-6 text-center">
          <Link href="/about" className="text-[14px] font-medium text-navy underline underline-offset-2">
            쏘웰라 AI 전체 소개 보기 →
          </Link>
        </p>
        <p className="mt-4 text-center text-[12px] leading-5 text-slate-500">{C.ABOUT_DISCLAIMER}</p>
      </div>
    </details>
  );
}
