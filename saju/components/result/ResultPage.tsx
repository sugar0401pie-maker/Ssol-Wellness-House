import "server-only";
import { notFound, redirect } from "next/navigation";
import "./result.css";
import { getResult, isResultId } from "@/lib/store";
import { uiCopy, priceNow } from "./copy";
import { fill } from "@/lib/text";
import { testName, type TestName, KAKAO_SHARE_FILE, KAKAO_SHARE_SIZE } from "@/lib/tests";
import { keyAt, isDecisionAnswer, seededShuffle, hashString } from "@/lib/resultView";
import { PageHead, PageNav, PageArt, ShareBar, Foot } from "./parts";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://saju.ssolwellnesshouse.com";
import { artFor } from "@/lib/pageArt";
import { shareMessage } from "@/lib/shareText";
import SwipeNav from "./SwipeNav";
import PageFoot from "@/components/common/PageFoot";
import { PayBox, BlurTeaser } from "./Locked";
import { unlockedBody } from "./pageBody";
import { Suspense } from "react";
import XPurchase from "./XPurchase";
import { Md } from "./Md";
import TrackView from "@/components/events/TrackView";
import TermBox from "./TermBox";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * 결과 한 쪽(/result/{id}/{n}, /result/{id}/sal/{1|2|3}).
 * 결제 가림(설계 문서 5장): 1~free_pages쪽은 무료. 그 뒤 쪽은 paid가 false면 이용자 결과를 그리지도 보내지도 않는다 —
 * 쪽 제목, 쪽 예고(ui_copy), 흐린 가상 예시(ui_copy.blur.samples), 결제 상자만.
 */
export default async function ResultPage({ id, n, opened }: { id: string; n: number; opened: boolean }) {
  if (!isResultId(id)) notFound();
  const r = await getResult(id);
  if (!r) notFound();
  if (r.page?.stop) redirect("/safety");

  const ui = uiCopy();
  const test: TestName = testName(r.slug);
  const order: string[] = ui.layout?.order_by_test?.[test] ?? [];
  const total = order.length;
  const key = keyAt(order, n);
  if (!key) notFound();
  const def: any = (ui.pages as any[]).find((p) => p.key === key) ?? {};
  const nick = r.nickname;
  const freePages: number = ui.layout?.free_pages ?? 3;
  const unlocked = n <= freePages || r.paid === true;

  const title = fill(def.title_by_test?.[test] ?? def.title ?? "", {
    nickname: nick,
    area: unlocked ? String(r.page?.values?.area ?? "") : "",
  });
  const isLast = n === total;
  // 카카오톡 공유: 살 이름만(결제 전이면 1위 살이 유료라 2위 살 — /share 화면과 같은 기준). 닉네임·고민·생년월일 없음.
  const shareCards = (r.page?.cards ?? []) as { name: string }[];
  const shareSal = (r.paid ? shareCards[0] : shareCards[1])?.name ?? "";

  let body: React.ReactNode;
  if (unlocked) {
    body = await unlockedBody({ id, n, r, ui, test, nick, opened, key });
  } else {
    // ---- 결제 전 유료 쪽: 여기서부터는 공개 문구만 ----
    const pw = ui.paywall ?? {};
    const price = priceNow().priceText;
    const decision = isDecisionAnswer(r.page?.route?.answer);
    const reviewsSrc: string[] = (ui.reviews?.saju ?? []).length >= 5 ? ui.reviews.saju : (ui.reviews?.fallback_from_tarot ?? []);
    const reviews = seededShuffle(reviewsSrc, hashString(`${id}:${n}`));
    // 대표 살 쪽(p4)도 다른 유료 쪽과 같은 모양(예고 + 흐림 + 결제 상자) — 카드 뒷면·뒤집기는 쓰지 않는다(대표님 2026-11-27).
    // p4에는 흐림 예시가 따로 없어 같은 살 카드 형식인 sal2 예시를 빌려 쓴다(가상 예시).
    const rawSample = ui.blur?.samples?.[key] ?? (key === "p4" ? ui.blur?.samples?.sal2 : undefined);
    const sample: string =
      typeof rawSample === "string" ? rawSample : typeof rawSample?.[test] === "string" ? rawSample[test] : key === "p10" ? (ui.cta_chat?.body ?? "") : "";
    const teaser: string = def.teaser_by_test?.[test] ?? def.teaser ?? "";
    const firstPaid = n === freePages + 1;
    const p3def: any = (ui.pages as any[]).find((p) => p.key === "p3") ?? {};
    // 첫 유료 쪽의 '힘이 커지는 달 n번' 상자(ui_copy.pages[p3b].before_parts, stop.n_rule). 달 이름은 들어 있지 않다.
    const nLine: string = firstPaid && typeof r.page?.retro?.teaser === "string" ? r.page.retro.teaser : "";
    body = (
      <>
        <BlurTeaser teaser={teaser} sample={sample} />
        {nLine && (
          <div className="box">
            <b>{nLine}</b> {p3def.teaser_note ?? ""}
          </div>
        )}
        {firstPaid && (
          <p>
            <Md text={String(decision ? pw.body_decision : pw.body).replace(/\n/g, " ")} />
          </p>
        )}
        <PayBox
          title={fill(decision ? pw.title_decision : pw.title, { nickname: nick })}
          lead={fill(pw.price_lead ?? "", { price })}
          reviews={reviews}
          button="카카오페이로 결제하고 바로 이어서 읽기"
          id={id}
          page={n}
          pageKey={key}
          test={r.slug}
        />
      </>
    );
  }

  return (
    <>
      <PageHead n={n} total={total} access={def.access ?? (n <= freePages ? "무료" : "유료")} />
      <main className="pg">
        {/* 이벤트 기록(개발 요청서 ②): 쪽마다 한 번 · 마지막 쪽 · 결제 상자. 고민 글·생년월일은 넣지 않고 세부 코드·답 유형만. */}
        <TrackView
          name="result_page_view"
          props={{ page_key: key, page_no: n, sub: String(r.page?.worryParse?.subId0 ?? r.page?.worryParse?.subId ?? ""), sub_fill: String(r.page?.subFill ?? ""), answer_type: String(r.page?.route?.answer ?? "") }}
          test={r.slug}
          paid={r.paid === true}
          resultId={id}
          once={`rpv_${id}_${n}_${r.paid === true ? 1 : 0}`}
          resultStart={n === 1}
        />
        {isLast && <TrackView name="result_complete" test={r.slug} paid={r.paid === true} resultId={id} once={`rdone_${id}_${r.paid === true ? 1 : 0}`} />}
        {!unlocked && <TrackView name="paywall_view" props={{ page_key: key }} test={r.slug} paid={false} resultId={id} once={`pw_${id}_${n}`} />}
        <h2>
          <Md text={title} />
        </h2>
        {/* 쪽 그림(owner 2026-11-29): 쪽마다 정해진 그림(두 판 중 무작위), 정해지지 않은 쪽은 초기안 중 무작위 — lib/pageArt.ts */}
        {key !== "p10" && <PageArt src={artFor(r.slug, key, Math.random, id)} /> /* 14쪽은 그림 없음(대표님 2026-11-30) */}
        {/* 두려움(fear) 글: 1쪽에 '관계 속 두려움' 안내 상자, 방향은 그대로(2026-11-30 대표님 안전 규칙).
            폭력(violence) 안내 상자는 대표님 결정(10-30)으로 띄우지 않는다 — 방향 끄기·다가가는 실천 빼기는 엔진이 한다. */}
        {n === 1 && r.page?.safety?.fear && !r.page?.safety?.violence && ui.safety?.fear_box && (
          <div className="box">
            <b>관계 속 두려움</b>
            <br />
            {ui.safety.fear_box}
          </div>
        )}
        {body}
        {/* 용어 상자: 이 쪽에 나온 용어만(결제 전 유료 쪽은 예시 글뿐이라 넣지 않음) */}
        {unlocked && <TermBox body={body} extra={key === "p3b" ? ((r.page?.values?.lines ?? []) as { label?: string }[]).map((l) => l.label ?? "").join("\n") : ""} />}
        <Suspense fallback={null}>
          <XPurchase />
        </Suspense>
        <PageNav id={id} n={n} total={total} />
        {unlocked && ( /* 공유·저장은 1쪽부터 모든 테스트에(대표님 2026-12-01) */
          <ShareBar
            id={id}
            n={n}
            ev={{ page_key: key, paid: r.paid === true, test: r.slug }}
            save={ui.save?.button ?? ""}
            kakao={{
              url: `${SITE}/`, // 공유받은 사람은 바로 종합사주 첫 화면으로(대표님 2026-12-02)
              ...shareMessage(priceNow(), {
                title: shareSal ? fill(ui.share?.kakao_title ?? "", { sal: shareSal }) : (ui.tests?.[test]?.title ?? ""),
                description: ui.share?.kakao_desc ?? "",
              }),
              images: [`${SITE}${KAKAO_SHARE_FILE[r.slug]}`], // 테스트마다 정해진 공유 배너(대표님 2026-12-02)
              imageSize: KAKAO_SHARE_SIZE,
              buttonTitle: ui.share?.kakao_button ?? "",
              label: ui.share?.button ?? "",
            }}
          />
        )}
        <SwipeNav prev={n > 1 ? `/result/${id}/${n - 1}` : null} next={n < total ? `/result/${id}/${n + 1}` : null} />
        {/* 해석 안내 문단은 1쪽에만(대표님 2026-11-30: 쪽마다 나와 너무 잦음) */}
        {n === 1 && <Foot text={ui.disclaimer ?? ""} />}
        {isLast && r.safetyLevel === "watch" && ui.safety?.watch_note && <p className="foot">{ui.safety.watch_note}</p>}
      </main>
      {/* 리포트 화면 맨 아래에도 로그인/로그아웃 + 사업자 정보(대표님 2026-11-30, 다른 화면과 같은 PageFoot) */}
      <PageFoot />
    </>
  );
}
