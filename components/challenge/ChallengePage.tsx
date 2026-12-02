"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Modal from "@/components/community/Modal";
import { CHALLENGE_THEMES } from "@/lib/challenge/themes";
import { entryFromLocation } from "@/lib/challenge/pending";
import { isStartKey, planOf } from "@/lib/challenge/planView";
import { dayDiff, shortDate } from "@/lib/challenge/state";
import { rewardGrantedLine } from "@/lib/challenge/reward";
import TodayCard from "./TodayCard";
import {
  BottomBar,
  ChallengeHero,
  ChallengeShell,
  Loading,
  Stamps,
  bigBtn,
} from "./ChallengeParts";
import {
  callChallenge,
  challengePaths,
  dayCardMaker,
  notifyChallengeChanged,
  useChallenge,
} from "./useChallenge";

// 갓생러모임 첫 화면(/challenge) — 쏠 작심삼일 챌린지(요청문 v1.9.4 3·9·13장).
// 대표님 2026-11-25 "단계마다 나누게 / 화면 바꾸면 무조건 링크 나눠": 여기는 지금 상태(도장·오늘 몇 일차)만 보여 주고,
// 각 단계는 자기 주소로 간다 — 시작(/challenge/start/<마음>) · 인증(/challenge/day/N) · 카드(…/card) · 결과(…/done) · 완료 카드(/challenge/complete) · 기록(/challenge/history).
// 날짜·일차 판단은 서버(/api/challenge)가 한다. 사진은 이 기기에서만(서버에 안 올림).

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const dateWithDay = (d: string) =>
  `${shortDate(d)}(${WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;

export { notifyChallengeChanged };

// 하던 챌린지가 있는데 테스트에서 새 챌린지를 받아 시작 화면에 왔을 때, 시작 화면이 여기로 보내며 붙이는 주소(?offer=).
// 이 사이트 안의 챌린지 시작 주소만 받는다.
const OFFER = /^\/challenge\/start\/[a-z]+(\?[a-z]+=[0-9a-z-]+(&[a-z]+=[0-9a-z-]+)*)?$/i;

export default function ChallengePage() {
  const router = useRouter();
  const { data, setData, error } = useChallenge();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const params = useSearchParams();
  const offerRaw = params.get("offer");
  const offer = offerRaw && OFFER.test(offerRaw) ? offerRaw : null;

  // 테스트에서 온 주소는 그 챌린지 화면으로 옮긴다 — 쏠 타로 /challenge?from=tarot&result=… → /challenge/start/tarot?result=…(2026-11-26),
  // 예전 /challenge?theme=<마음> → 그 마음의 시작 화면.
  useEffect(() => {
    const t = entryFromLocation();
    if (t) router.replace(t);
  }, [router]);

  async function restart() {
    const prev = data?.current?.theme;
    setBusy(true);
    setNotice(null);
    try {
      const d = await callChallenge({ op: "restart" });
      setData(d);
      notifyChallengeChanged();
      if (d.view.kind === "pre")
        router.push(
          challengePaths.start(
            isStartKey(prev) ? prev : CHALLENGE_THEMES[0].key,
          ),
        );
    } catch {
      setNotice("지금은 저장하지 못했어요. 잠시 후 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  // 다른 챌린지 하기(대표님 2026-12-02): 하던 챌린지를 그만두고 새로 고른다. 새로 받은 챌린지(offer)가 있으면 그 화면으로.
  async function switchChallenge() {
    setBusy(true);
    setNotice(null);
    try {
      const d = await callChallenge({ op: "switch" });
      setData(d);
      notifyChallengeChanged();
      setConfirmSwitch(false);
      router.replace(offer ?? challengePaths.hub);
    } catch {
      setNotice("지금은 바꾸지 못했어요. 잠시 후 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const v = data?.view;
  const c = data?.current ?? null;
  // 대표님 2026-11-26: 테스트(타로)에서 받은 챌린지는 "보기" 없이 그대로 — 시작 전이면 바로 그 챌린지 화면으로. 질문 3개 답이 있으면 나에게 맞춘 챌린지로.
  const jump = v?.kind === "pre" && (data?.suggest === "tarot" || data?.suggest === "me") ? data.suggest : null;
  useEffect(() => {
    if (jump) router.replace(challengePaths.start(jump));
  }, [jump, router]);
  const plan = planOf(c); // 시작할 때 남긴 계획(엔진·타로) 또는 세 가지 마음
  const day = v?.dayIndex != null ? plan.days[v.dayIndex] : null;
  const lastCk = c?.checkins[c.checkins.length - 1];
  // 대표님 12-02: "다른 챌린지 하기"는 버튼 말고 챌린지 내용 오른쪽 아래에 약관 글씨 크기로 작게
  const switchLink = (
    <p className="mt-2 text-right">
      <button type="button" onClick={() => setConfirmSwitch(true)} className="text-[11px] text-night-dim underline underline-offset-2">
        다른 챌린지 하기
      </button>
    </p>
  );
  const received = data?.received ?? [];

  return (
    <ChallengeShell>
      <div className="relative px-5 pb-4 pt-6 text-center">
        <ChallengeHero />
        {/* 대표님 2026-11-25 문구 */}
        <p className="mt-3 break-keep text-[13.5px] leading-5 text-night-sub">
          갓생러가 별 거 있나요?
          <br />
          나와의 약속 3일만 지켜도 당신은 갓생러~!
        </p>

        {!v && <Loading error={error} />}

        {v && (
          <>
            <Stamps c={c} stamped={v.stamped} dim={v.kind === "pre"} />
            {v.todayLine && (
              <p className="mt-3 text-[24px] font-bold leading-snug">
                {v.todayLine}
              </p>
            )}
            {v.msg && (
              <p
                className="mx-1 mt-2 whitespace-pre-line break-keep text-[13.5px] leading-[1.55] text-night-sub"
                aria-live="polite"
              >
                {v.msg}
              </p>
            )}

            {offer && v.kind !== "pre" && (
              <div className="mt-4 rounded-2xl border border-night-amber bg-night-panel p-4 text-left">
                <p className="text-[15px] font-bold">새로 받은 챌린지가 있어요</p>
                <p className="mt-1 break-keep text-[13.5px] leading-snug text-night-sub">
                  지금 하던 챌린지를 계속할지, 새 챌린지로 바꿀지 골라 주세요. 계속해도 새 챌린지는 아래 ‘테스트에서 받은 챌린지’에 남아 있어요.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => router.replace(challengePaths.hub)} className="min-h-11 rounded-full border border-night-border text-[14px]">
                    지금 챌린지 계속
                  </button>
                  <button type="button" onClick={() => setConfirmSwitch(true)} className="min-h-11 rounded-full bg-night-amber text-[14px] font-bold text-night-on-amber">
                    새 챌린지로 바꾸기
                  </button>
                </div>
              </div>
            )}

            {/* 시작 전: 마음 고르기 — 고르면 그 마음의 시작 화면(3일 계획)으로 */}
            {/* 2026-11-26 대표님: 테스트(타로)에서 받은 챌린지 → 그대로 · 질문 3개 답이 있으면 엔진이 사람마다 · 없으면 질문 3개 권유(건너뛰면 아래 세 가지) */}
            {v.kind === "pre" && data?.suggest === "questions" && (
              <Link
                href={challengePaths.questions(1)}
                className="mt-4 flex min-h-12 items-center justify-between rounded-2xl border border-night-amber bg-night-panel px-4 text-left text-[15px] text-night-text"
              >
                질문 3개로 나에게 맞는 챌린지 찾기
                <span aria-hidden="true" className="text-night-amber">›</span>
              </Link>
            )}

            {v.kind === "pre" && !jump && (
              <div className="mt-4 text-left">
                <p className="text-[13px] text-night-sub">
                  {data?.suggest === "questions" ? "질문 없이 세 가지 중에서 고를게요" : "요즘 나에게 제일 필요한 것"}
                </p>
                {/* 대표님 2026-11-26: 세 개를 타원(알약) 버튼으로 한 줄에 */}
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {CHALLENGE_THEMES.map((th) => (
                    <Link
                      key={th.key}
                      href={challengePaths.start(th.key)}
                      className="flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-night-border bg-night-panel px-2 text-[14px]"
                    >
                      {th.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {v.kind === "todo" && day && (
              <div className="mt-4 rounded-2xl bg-night-panel p-4 text-left">
                {/* CSO v2.41: 엔진 3일차 새 과제는 앞에 한 줄 질문(「어제 해 본 ○○, 어땠어요?」)을 붙여 돌아보기를 대신한다 */}
                {day.ask && <p className="mb-3 text-[15px] leading-snug text-night-soft">{day.ask}</p>}
                <p className="text-[16px] text-night-amber">오늘의 행동</p>
                <p className="mt-1 text-[18px] leading-snug">{day.action}</p>
                {day.proof && (
                  <p className="mt-1 text-[13px] text-night-sub">{day.proof}</p>
                )}
                {switchLink}
              </div>
            )}
            {(v.kind === "doneToday" || v.kind === "wait") && <div className="mt-2">{switchLink}</div>}

            {v.kind === "doneToday" && c && lastCk && (
              <TodayCard
                key={`${c.id}:${lastCk.n}`}
                make={dayCardMaker(c.id, lastCk)}
                title={`갓생살기 ${lastCk.n}일차 달성!`}
                fileName={`ssol-challenge-day${lastCk.n}.png`}
                shareText={lastCk.memo ?? ""}
              />
            )}

            {v.kind === "complete" && data?.reward?.granted && (
              <p className="mx-1 mt-3 break-keep rounded-2xl bg-night-panel px-4 py-3 text-[14.5px] leading-snug">
                {rewardGrantedLine(data.reward.expiresAt)}
              </p>
            )}

            {v.kind === "complete" && c && (
              <Link
                href={challengePaths.complete}
                className="mx-auto mt-4 block w-[64%]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 바탕 그림 미리보기 */}
                <img
                  src="/challenge/card-all.webp"
                  alt="3일 모두 완료 카드 보기"
                  className="w-full rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,.4)]"
                />
                <span className="mt-2 block text-[13px] text-night-soft underline underline-offset-4">
                  완료 카드 만들기
                </span>
              </Link>
            )}

            {notice && (
              <p className="mt-3 text-[13.5px] text-night-yellow" role="alert">
                {notice}
              </p>
            )}
          </>
        )}
      </div>

      {v && v.kind !== "pre" && (
        <BottomBar>
          {v.kind === "todo" ? (
            <Link href={challengePaths.day(v.n)} className={bigBtn}>
              {v.n}일차 인증하러 가기
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => v.button.op === "restart" && void restart()}
              disabled={!v.button.enabled || busy}
              className={bigBtn}
            >
              {v.button.label}
            </button>
          )}
        </BottomBar>
      )}

      {v && (
        <div className="relative px-5 pb-10">
          {c && lastCk && v.kind !== "doneToday" && (
            <Link
              href={challengePaths.card(lastCk.n)}
              className="mt-1 block w-full rounded-full border border-night-border bg-night-panel py-2.5 text-center text-[14.5px]"
            >
              {lastCk.n}일차 카드 다시 보기
            </Link>
          )}
          {c && v.kind !== "pre" && data && (
            <p className="mt-2 text-center text-[12px] text-night-dim">
              {dateWithDay(data.today)}
              {dayDiff(data.today, c.startedDay) >= 0 &&
                ` · 시작 후 ${dayDiff(data.today, c.startedDay) + 1}일째`}
            </p>
          )}
          {received.length > 0 && (
            <section aria-label="테스트에서 받은 챌린지" className="mt-6 border-t border-night-line pt-4">
              <p className="text-[15px] font-bold">테스트에서 받은 챌린지</p>
              <ul className="mt-2 space-y-1.5">
                {received.map((r) => (
                  <li key={r.resultId}>
                    <Link href={`${challengePaths.start("tarot")}?result=${r.resultId}`} className="flex items-center gap-2 rounded-xl bg-night-panel px-3 py-2.5 text-left">
                      <span className="shrink-0 text-[11.5px] text-night-amber">{r.source === "saju" ? "사주" : "타로"}</span>
                      <span className="min-w-0 flex-1 truncate text-[14px]">{r.first}</span>
                      <span className="shrink-0 text-[11.5px] text-night-dim">{shortDate(new Date(new Date(r.createdAt).getTime() + 9 * 3600_000).toISOString().slice(0, 10))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Link
            href={challengePaths.history}
            className="mt-6 flex min-h-12 items-center justify-between border-t border-night-line text-[17px] font-bold"
          >
            그동안의 갓생 챌린지 기록
            <span aria-hidden="true" className="text-[14px] text-night-dim">
              ›
            </span>
          </Link>
        </div>
      )}
      {confirmSwitch && v && (
        <Modal title="지금 챌린지를 그만둘까요?" onClose={() => setConfirmSwitch(false)}>
          <p className="whitespace-pre-line break-keep text-[14px] leading-6 text-night-soft">
            {v.kind === "complete"
              ? "3일을 모두 채운 챌린지는 완료로 남아요."
              : "지금까지 한 기록은 그동안의 갓생 챌린지 기록에 남아요.\n새 챌린지는 1일차부터 다시 시작해요."}
            {data?.checkedInToday ? "\n오늘은 이미 인증해서 새 챌린지는 내일이 1일차예요." : ""}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirmSwitch(false)} className="min-h-11 rounded-full border border-night-border text-[14px]">
              계속할게요
            </button>
            <button type="button" onClick={() => void switchChallenge()} disabled={busy} className="min-h-11 rounded-full bg-night-amber text-[14px] font-bold text-night-on-amber disabled:opacity-50">
              {offer ? "새 챌린지로 바꾸기" : "다른 챌린지 고르기"}
            </button>
          </div>
        </Modal>
      )}
    </ChallengeShell>
  );
}
