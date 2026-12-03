import { NextResponse } from "next/server";
import { buildResult, composeFollowup, screenWorry, timeNote } from "@/lib/engine";
import { handoffChallenge } from "@/lib/challenge";
import { newResultId, saveResult } from "@/lib/store";
import { isTestSlug, testName } from "@/lib/tests";
import { requestIsMaster, requestUserId } from "@/lib/authServer";
import { cleanAnswers, cleanBirth, cleanNickname, cleanWorry } from "@/lib/validate";
import { verifySafety } from "@/lib/safetyToken";
import { countEvent } from "@/lib/counters";
import { sanitizeUtm } from "@/lib/admin/utm";

// 계산 화면(/{type}/calc)이 부른다: 입력을 다시 검사 → 안전 확인 → 엔진으로 결과 조립 → 저장 → 결과 번호.
// 위기면 결과를 만들지도 저장하지도 않는다. 생년월일·고민 글은 로그에 남기지 않는다.
// 로그인해야 테스트를 할 수 있다(owner 2026-11-28, 타로와 같음) — 결과는 그 계정에 저장한다(내 결과 · 쏘웰라 챌린지 넘김).
export async function POST(req: Request) {
  const userId = await requestUserId(req);
  if (!userId) return NextResponse.json({ error: "로그인이 필요해요.", next: "login" }, { status: 401 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const slug = String(body.slug ?? "");
  const nickname = cleanNickname(body.nickname);
  const birth = cleanBirth(body.birth);
  if (!isTestSlug(slug) || !nickname || !birth || body.ageOk !== true) {
    return NextResponse.json({ error: "입력을 다시 확인해 주세요." }, { status: 400 });
  }
  const raw = cleanWorry(body.worry);
  const worry = await composeFollowup(raw, cleanAnswers(body.answers));

  // 서버에서 한 번 더 안전 확인(화면 단계를 건너뛰고 바로 부른 경우도 막는다). 판단 실패 = 위기 쪽으로.
  // 고민 화면에서 이 글(raw)로 받은 AI 결과가 서명돼 있으면 다시 부르지 않는다. 낱말 검사는 덧붙인 답까지 합친 글로 다시 한다.
  const s = worry ? await screenWorry(worry, raw ? verifySafety(body.safetyToken, raw) : undefined) : { level: "none" as const, stop: false, ai: null };
  if (s.stop) {
    await countEvent(slug, "safety");
    return NextResponse.json({ next: "safety" });
  }

  let page;
  try {
    page = await buildResult(birth, testName(slug), worry, nickname, s.ai);
  } catch {
    return NextResponse.json({ error: "사주를 계산하지 못했어요. 생년월일을 다시 확인해 주세요." }, { status: 422 });
  }
  if (page.stop) {
    await countEvent(slug, "safety");
    return NextResponse.json({ next: "safety" });
  }

  const id = newResultId();
  // 마스터 계정은 처음부터 모든 쪽이 열린 결과로 저장한다(대표님 2026-11-30). 결제 기록(주문·금액)은 남기지 않는다.
  const master = await requestIsMaster(req);
  await saveResult({
    id,
    slug,
    createdAt: new Date().toISOString(),
    nickname,
    worry,
    page,
    paid: master,
    paidAt: master ? new Date().toISOString() : null,
    safetyLevel: s.level,
    timeNote: await timeNote(birth),
    challenge: handoffChallenge(page.challenge),
    userId: userId === "dev-local" ? null : userId,
    birth,
    utm: sanitizeUtm(body.utm), // 광고 소재(관리자 화면, 대표님 2026-12-03). 광고 이름표만, 사람 정보 없음
  });
  return NextResponse.json({ next: "result", id });
}
