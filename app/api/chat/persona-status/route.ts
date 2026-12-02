import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromAuthHeader } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAccessCode } from "@/lib/security/accessCode";
import { loadQuizPersona } from "@/lib/mypage/loadQuizPersona";
import { loadTarotWelcome } from "@/lib/tarot/loadTarotInsight";
import { TAROT_CARDS } from "@/lib/tarot/catalog";
import { loadAstroGreeting } from "@/lib/mypage/loadAstroGreeting";
import { astroOpeningFromSearch } from "@/lib/persona/astroGreeting";
import { loadChatCardInsight } from "@/lib/interp/insightsStore";
import { loadLatestTest } from "@/lib/persona/latestTest";

// 채팅 첫 화면이 무엇을 보여 줄지 정하려고 부르는 가벼운 조회(2026-10-22): ① 디저트 유형 테스트 결과가 있는지(없으면 성향 질문 대신 일상 문구) ②
// 점성술(쏠 아스트로 하우스) 결과를 보고 넘어온 사용자인지와 그때 고른 "요즘 신경 쓰이는 부분"(Q1) → 환영 인사·시작 문구. 유형·결과 내용은 싣지 않는다.
// astro_results는 점성술 앱 소유라 읽기만 하고, 읽지 못하면 "점성술에서 오지 않음"으로 둔다.
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  if (!checkAccessCode(req.headers.get("x-access-code"))) return NextResponse.json({ error: "접속 코드가 올바르지 않습니다." }, { status: 403 });
  const userId = await getUserIdFromAuthHeader(req.headers.get("authorization"));
  if (!userId) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const admin = createAdminClient();
  // 점성술 [쏘웰라와 대화 시작하기]로 들어온 경우(?from=astro&result=…)만 그 결과의 맞춤 첫 인사를 함께 준다(2026-10-26).
  const opening = astroOpeningFromSearch(req.nextUrl.search);
  const safe = async <T,>(f: () => PromiseLike<T>, fallback: T): Promise<T> => { try { return await f(); } catch { return fallback; } };
    // 2026-10-26: 타로 결과 10쪽 버튼으로 넘어오면 ?tarot=<결과 id> — 본인 결과일 때만 고민 글·세 번째 카드로 맞춤 인사.
  const tarotId = req.nextUrl.searchParams.get("tarot");
  // 2026-11-25 대표님: 지난 대화에서 비친 마음(가장 최근 대화 기준 한 개)을 새 대화 첫 화면에도 알려 준다(고민 타파 카드와 같은 내용).
  // 2026-11-26: 가장 최근에 본 테스트(여러 개 본 사람은 그 테스트 기준으로 첫 메시지 — 화면이 이 기기에 없으면 /api/chat/test-opening으로 만든다)
  const [persona, astro, profile, astroGreeting, tarotRow, insightText, latestTestRaw, lastChat] = await Promise.all([
    safe(() => loadQuizPersona(admin, userId, { includeReport: false }), null),
    safe(async () => (await admin.from("astro_results").select("answers, nickname").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle()).data, null),
    safe(async () => (await admin.from("profiles").select("nickname, display_name").eq("user_id", userId).maybeSingle()).data, null),
    opening ? safe(() => loadAstroGreeting(admin, userId, opening.resultId), null) : Promise.resolve(null),
    tarotId ? safe(() => loadTarotWelcome(admin, userId, tarotId), null) : Promise.resolve(null),
    safe(() => loadChatCardInsight(admin, userId), null),
    safe(() => loadLatestTest(admin, userId), null),
    safe(async () => (await admin.from("chat_sessions").select("last_message_at").eq("user_id", userId).is("deleted_at", null).not("last_message_at", "is", null).order("last_message_at", { ascending: false }).limit(1).maybeSingle()).data?.last_message_at as string | null, null),
  ]);
  // 대표님 12-02: 한 번이라도 대화한 사람에게는 "최근 나눈 대화를 보면, 이런 마음이 보여요" 카드. 단 마지막 대화 뒤에 테스트를 또 봤으면 그 테스트 내용으로 시작.
  const testAfterChat = !!latestTestRaw && (!lastChat || Date.parse(latestTestRaw.at) > Date.parse(lastChat));
  const latestTest = testAfterChat ? latestTestRaw : null;
  const insight = lastChat && !testAfterChat ? insightText : null;
  let tarot: { worry: string | null; card: string | null } | null = null;
  if (tarotRow) {
    const picks = Array.isArray(tarotRow.picks) ? (tarotRow.picks as { id?: string; position?: string }[]) : [];
    const key = picks.find((p) => p.position === "step") ?? picks[2];
    // 세 번째 카드(앞으로의 열쇠)는 타로에서 결제 뒤에만 공개(2026-11-02) — 결제 전이면 인사에 카드 이름을 넣지 않는다
    tarot = { worry: tarotRow.worry, card: (tarotRow.paid && key?.id && TAROT_CARDS[key.id]?.name) || null };
  }
  let q1: string | null = null;
  if (astro) {
    let a: unknown = astro.answers;
    if (typeof a === "string") { try { a = JSON.parse(a); } catch { a = null; } }
    const v = (a as { q1?: unknown } | null)?.q1;
    q1 = typeof v === "string" && v.trim() ? v.trim() : null;
  }
  return NextResponse.json({
    hasPersona: !!persona,
    typeName: persona?.name ?? null, // 첫 인사에 쓰는 디저트 유형 이름(결과 내용·점수는 싣지 않음)
    hasReport: persona?.hasReport === true,
    fromAstro: !!astro,
    astroQ1: q1,
    astroGreeting,
    tarot,
    insight,
    latestTest,
    nickname: profile?.nickname || profile?.display_name || tarotRow?.nickname || (astro?.nickname as string | null) || null,
  });
}
