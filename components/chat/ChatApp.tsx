"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@/lib/supabase/browser";
import { revealText } from "@/lib/ui/typewriter";
import { authHeaders } from "@/lib/supabase/authHeaders";
import { EVERYDAY_QUESTION_GROUPS, SUGGESTED_QUESTION_GROUPS, pickRandomSuggestedQuestions, type SuggestedQuestionGroup } from "@/lib/persona/suggestedQuestions";
import { ASTRO_Q1_CHIPS, DEFAULT_GREETING, chooseStarterChips, welcomeGreeting, type WelcomeStatus } from "@/lib/persona/welcome";
import { ASTRO_OPENING_FROM, astroOpeningFromSearch, type AstroOpening } from "@/lib/persona/astroGreeting";
import { boardInsightLeadIn } from "@/components/app/InsightsSection";
import { pickSparkle, withSparkle } from "@/lib/chat/sparkle";
import { testOpeningKey, testOpeningSourceFrom, type TestOpeningSource } from "@/lib/persona/testOpeningSource";
import TrialPaywallOverlay from "./TrialPaywallOverlay";
import { allOnboardingAnswersBlank } from "@/lib/onboarding/schema";
import { onboardingPromptDue } from "@/lib/onboarding/promptTiming";
import { choicesForMessage } from "@/lib/theory/offer";
import ThinkingBubble from "./ThinkingBubble";
import CardChoices from "./CardChoices";
import type { CardPayload, CardPick } from "@/lib/cards/flow";
import type { Choice, ChoiceId } from "@/lib/theory/types";

// choices: 이 말풍선 아래에 보여줄 선택 칩("행동 제안받기"/"내 고민 더 알아보기" — lib/theory).
// 대화의 맨 마지막 말풍선이고 아직 답하지 않았을 때만 화면에 나온다.
// action: 답 아래 버튼(2026-11-18 — 마이페이지 "도움받을 곳"·안내 화면). 서버가 정한 앱 안 주소로만 이동한다.
type Message = { id: number; role: "user" | "assistant"; content: string; choices?: readonly Choice[]; card?: CardPayload; action?: { label: string; href: string } };

// 저장된 대화를 다시 불러올 때(서버는 role/content만 준다), 마지막 말이 선택 안내/연장 안내이면 칩을 되살린다.
function withOfferChoices(list: Message[]): Message[] {
  const last = list[list.length - 1];
  const choices = last && last.role === "assistant" ? choicesForMessage(last.content) : null;
  if (!last || !choices) return list;
  return [...list.slice(0, -1), { ...last, choices: [...choices] }];
}
type SessionSummary = {
  sessionId: string;
  topicTag: string | null;
  startedAt: string;
  lastMessageAt: string;
  safetyFlag: "none" | "elevated" | "crisis";
};

// 첫 인사말은 lib/persona/welcome.ts(기본 인사 + 점성술에서 온 사용자용 환영 인사)에 있다.

// 2026-09-28: 홈/채팅/마이페이지가 "/home", "/chat", "/mypage" 개별 주소로 나뉘면서, 채팅 탭을
// 벗어났다 돌아오면 이 컴포넌트가 새로 마운트된다(예전엔 세 탭을 전부 마운트해두고 CSS로만
// 숨겨서 이 문제가 없었다). 지금 나누고 있던 대화가 사라지지 않도록, 활성 세션 id를
// localStorage에 저장해두고 마운트 시 자동으로 그 대화를 불러온다. 개인정보(대화 내용)는
// 저장하지 않고 세션 id만 저장한다 — 실제 메시지는 항상 서버에서 다시 불러온다.
const ACTIVE_SESSION_KEY = "ssol_active_chat_session";

function saveActiveSessionId(id: string | null) {
  try {
    if (id) localStorage.setItem(ACTIVE_SESSION_KEY, id);
    else localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // 프라이빗 브라우징 등으로 localStorage를 못 쓰면 그냥 세션 복원 기능만 조용히 빠진다.
  }
}

// 2026-11-25 대표님 "화면 바꾸면 무조건 링크 나눠": 새 대화 /chat · 이어 보는 대화 /chat/<대화 id> · 지난 대화 목록 /chat/history.
// 채팅 화면은 그대로 두고 주소만 바꾼다(history.replaceState — Next.js 라우터와 맞춰지고, 뒤로 가기는 채팅에 들어오기 전 화면으로).
// 대화 id는 대화 내용이 아니고, 서버가 본인 대화인지 확인한 뒤에만 내용을 준다.
function setChatPath(path: string) {
  try {
    if (window.location.pathname.startsWith("/chat") && window.location.pathname !== path) window.history.replaceState(window.history.state, "", path);
  } catch {
    // 주소를 못 바꿔도 대화에는 지장 없다.
  }
}
const chatPathFor = (id: string | null) => (id ? `/chat/${id}` : "/chat");

// 대화 목록에 "언제"를 사람이 읽기 편하게 보여준다 — 오늘/어제는 시각만, 그 외엔 날짜만.
function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const time = d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  if (isSameDay(d, now)) return `오늘 ${time}`;
  if (isSameDay(d, yesterday)) return `어제 ${time}`;
  return d.toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

const CHAT_DARK_KEY = "ssol.chatDark";
const SHOW_ONBOARDING_PROMPT = false;

export default function ChatApp({ initialSessionId, openHistoryOnMount }: { initialSessionId?: string; openHistoryOnMount?: boolean } = {}) {
  const router = useRouter(); // 2026-11-25: 온보딩·지난 대화는 자기 주소(/onboarding/N · /chat/history)로
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  // 2026-11-18(3부-3): 새 대화 첫머리 — 지난번에 고른 작은 연습이 있으면 "해 보니 어땠어요?" 카드(서버 /api/tasks/opening). 그냥 글을 쓰면 사라진다.
  const [taskOpening, setTaskOpening] = useState<CardPayload | null>(null);
  const isEmptyChat = messages.length === 0;
  // 선택지 카드의 "다른 이유가 있어요": 다음에 쓰는 글을 그 카드의 직접 쓴 답으로 보낸다(2026-10-20).
  const [otherFor, setOtherFor] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [showSuggested, setShowSuggested] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [paywallBlocked, setPaywallBlocked] = useState(false);
  // 2026-10-06 owner 결정: 한 대화에서 사용자 메시지 20개가 상한 — 도달하면 새 대화 안내 팝업을 띄운다.
  const [showSessionLimit, setShowSessionLimit] = useState(false);
  // 2026-10-01: 무료체험 일수가 심층보고서 보유 여부로 7일/3일 갈리므로, 안내 문구에 실제
  // 적용된 일수를 보여주기 위해 함께 받아둔다(기본값 7 — 조회 실패 시에도 문구가 비지 않게).
  const [trialDays, setTrialDays] = useState(7);
  // 2026-09-28 owner 요청: 온보딩을 "닫기"로 건너뛴 사용자가 채팅에 들어오면, 첫 인사말
  // 바로 아래에 온보딩을 다시 열 수 있는 안내+버튼을 보여준다. 완료한 사용자에겐 안 보인다 —
  // 단, "완료" 처리는 됐어도 모든 문항을 건너뛰기만 해서 실제 답변이 하나도 없는 사람은
  // 예외로 동일하게 보여준다(showPrompt = 완료 안 함 OR 완료했지만 답변이 전부 비어있음).
  const [onboarding, setOnboarding] = useState<{
    completed: boolean;
    nickname: string | null;
    title: string;
    showPrompt: boolean;
  } | null>(null);
  // 2026-09-28 owner 요청(시안 .chipq): 대화 시작 전(메시지가 아직 없을 때)엔 첫 인사말 밑에
  // 눌러볼 만한 질문 몇 개를 칩으로 랜덤 노출한다 — lazy initializer로 마운트 시 한 번만 뽑아서
  // 리렌더될 때마다 바뀌지 않게 한다. 대화가 시작되면(messages.length>0) 더 이상 안 보인다.
  // 2026-10-22: 성향 질문은 테스트 결과가 있는 사용자에게만. 없으면(점성술 등으로 들어온 분 포함) 일상 고민 시작 문구 — 위 설명과 lib/persona/suggestedQuestions.ts 참고.
  // 테스트 결과 여부를 알기 전(null)에는 칩을 보이지 않는다(잘못된 칩이 잠깐 보였다 바뀌는 것을 막음).
  // 점성술(쏠 아스트로 하우스)을 보고 넘어온 사용자는 환영 인사와, 그때 고른 영역에 맞춘 시작 문구를 본다(lib/persona/welcome.ts).
  const [welcome, setWelcome] = useState<WelcomeStatus | null>(null);
  // 2026-10-26: 쏠 타로 하우스 결과 10쪽 버튼(…/chat?from=tarot&result=<id>)으로 들어온 경우 그 결과 id.
  // 첫 인사(persona-status)와, 이 화면에서 시작하는 대화가 참고할 타로 결과(채팅 API의 tarotResultId)에 쓴다. 주소만 읽어 화면에 그리지 않으므로 서버 렌더와 어긋나지 않는다.
  const [tarotResultId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const q = new URLSearchParams(window.location.search);
    return q.get("from") === "tarot" ? q.get("result") : null;
  });
  // 2026-10-26: 점성술 [쏘웰라와 대화 시작하기]로 들어왔는지(/chat?from=astro&result=…). 들어온 그 순간의 새 대화에서만
  // 그 결과의 맞춤 첫 인사를 보여 주고, 첫 메시지와 함께 서버에 알려 인사를 대화 기록에도 남긴다(lib/persona/astroGreeting.ts).
  const astroOpening = useRef<AstroOpening | null>(typeof window === "undefined" ? null : astroOpeningFromSearch(window.location.search));
  // 2026-11-25 대표님: 테스트(타로·점성술·디저트 유형)를 하고 들어오면 고정 인사 대신 결과를 요약하고 마음을 먼저 짚은 뒤 "더 궁금한 고민이 있나요?"로 묻는 첫 메시지.
  // 주소는 첫 그림 때 한 번만 읽는다(점성술 주소는 아래에서 지운다). "pending"이면 만드는 중(말풍선에 점 세 개), null이면 예전 고정 인사.
  const [testSrc] = useState<TestOpeningSource | null>(() => (typeof window === "undefined" ? null : testOpeningSourceFrom(window.location.search)));
  const [testOpening, setTestOpening] = useState<string | null | "pending">(() => (testSrc ? "pending" : null));
  // 2026-11-26 대표님: 테스트 버튼으로 오지 않아도(홈·하단 메뉴로 들어와도) 여러 테스트 중 가장 최근 것 기준 첫 메시지.
  // 결과마다 한 번만 만들어 이 기기에 저장해 두고(localStorage) 다시 쓴다. 지난 대화를 열면 쓰지 않는다.
  const [latestOpening, setLatestOpening] = useState<string | null | "pending">(null);
  const [personaChips] = useState(() => pickRandomSuggestedQuestions(3));
  const [everydayChips] = useState(() => pickRandomSuggestedQuestions(3, EVERYDAY_QUESTION_GROUPS));
  const starter = welcome ? chooseStarterChips(welcome, { persona: personaChips, everyday: everydayChips }) : { chips: [], persona: false };
  const starterChips = starter.chips;
  const hasPersona = welcome?.hasPersona === true;
  // "추천 질문" 목록: 점성술에서 고른 영역이 있으면 그 이야기를 맨 위에(이미 일상 묶음과 같은 것이면 중복하지 않음), 그다음 테스트 결과 여부에 따른 목록.
  const astroArea = welcome?.astroQ1 ? ASTRO_Q1_CHIPS[welcome.astroQ1] : undefined;
  const suggestedGroups: SuggestedQuestionGroup[] = [
    ...(astroArea && !EVERYDAY_QUESTION_GROUPS.some((g) => g.questions === astroArea) ? [{ title: `${welcome?.astroQ1} 이야기`, questions: astroArea }] : []),
    ...(hasPersona ? SUGGESTED_QUESTION_GROUPS : EVERYDAY_QUESTION_GROUPS),
  ];
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const sessionId = useRef<string | null>(null);
  const cancelReveal = useRef<(() => void) | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => () => cancelReveal.current?.(), []); // 화면을 벗어나면 진행 중이던 연출 정리

  // 메시지를 보내보기 전에 미리 확인해서, 무료체험이 끝난 사용자는 바로 안내를 볼 수 있게 한다.
  // 최종 차단은 서버(app/api/chat)가 하므로, 이 조회가 실패하거나 느려도 안전에는 영향이 없다.
  useEffect(() => {
    let cancelled = false;
    async function checkAccess() {
      const token = await getAccessToken();
      if (!token) return;
      try {
        const res = await fetch("/api/billing/status", { headers: authHeaders(token) });
        if (!res.ok) return;
        const data = (await res.json()) as { allowed: boolean; trialDays: number };
        if (cancelled) return;
        if (!data.allowed) setPaywallBlocked(true);
        if (typeof data.trialDays === "number") setTrialDays(data.trialDays);
      } catch {
        // 조회 실패 시엔 막지 않는다 — 실제 차단은 서버가 메시지를 보낼 때 한 번 더 확인한다.
      }
    }
    void checkAccess();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!testSrc) return;
    let cancelled = false;
    const key = `ssol.testOpening:${testOpeningKey(testSrc)}`;
    void (async () => {
      let text: string | null = null;
      try {
        text = sessionStorage.getItem(key); // 같은 결과로 다시 들어오면 새로 만들지 않는다
      } catch {
        /* 저장소를 못 쓰면 새로 만든다 */
      }
      if (!text) {
        try {
          const token = await getAccessToken();
          const qs = new URLSearchParams({ from: testSrc.kind, ...(testSrc.kind !== "quiz" && testSrc.resultId ? { result: testSrc.resultId } : {}) });
          const res = token ? await fetch(`/api/chat/test-opening?${qs}`, { headers: authHeaders(token) }) : null;
          const json = res?.ok ? ((await res.json()) as { text?: string | null }) : null;
          text = typeof json?.text === "string" ? json.text : null;
          if (text) {
            try {
              sessionStorage.setItem(key, text);
            } catch {
              /* 무시 */
            }
          }
        } catch {
          text = null; // 못 만들면 예전 고정 인사
        }
      }
      if (!cancelled) setTestOpening(text);
    })();
    return () => {
      cancelled = true;
    };
  }, [testSrc]);

  const latestKey = welcome?.latestTest?.key ?? null;
  useEffect(() => {
    const lt = welcome?.latestTest;
    if (testSrc || !lt || sessionId.current) return;
    let cancelled = false;
    const key = `ssol.latestOpening:${lt.key}`;
    void (async () => {
      let text: string | null = null;
      try {
        text = localStorage.getItem(key);
      } catch {
        /* 저장소를 못 쓰면 새로 만든다 */
      }
      if (!text) {
        if (!cancelled) setLatestOpening("pending");
        try {
          const token = await getAccessToken();
          const qs = new URLSearchParams({ from: lt.source.kind, ...(lt.source.resultId ? { result: lt.source.resultId } : {}) });
          const res = token ? await fetch(`/api/chat/test-opening?${qs}`, { headers: authHeaders(token) }) : null;
          const json = res?.ok ? ((await res.json()) as { text?: string | null }) : null;
          text = typeof json?.text === "string" ? json.text : null;
          if (text) {
            try {
              localStorage.setItem(key, text);
            } catch {
              /* 무시 */
            }
          }
        } catch {
          text = null;
        }
      }
      if (!cancelled && !sessionId.current) setLatestOpening(text);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 최근 테스트가 정해졌을 때 한 번(결과가 바뀌면 다시)
  }, [latestKey, testSrc]);

  useEffect(() => {
    let cancelled = false;
    async function checkPersona() {
      const token = await getAccessToken();
      if (!token) return;
      try {
        const o = astroOpening.current;
        const qs = o ? `?from=${ASTRO_OPENING_FROM}${o.resultId ? `&result=${o.resultId}` : ""}` : tarotResultId ? `?tarot=${encodeURIComponent(tarotResultId)}` : "";
        const res = await fetch(`/api/chat/persona-status${qs}`, { headers: authHeaders(token) });
        const json = res.ok ? ((await res.json()) as Partial<WelcomeStatus>) : null;
        if (!cancelled) setWelcome({ hasPersona: json?.hasPersona === true, fromAstro: json?.fromAstro === true, astroQ1: json?.astroQ1 ?? null, nickname: json?.nickname ?? null, typeName: json?.typeName ?? null, hasReport: json?.hasReport === true, astroGreeting: astroOpening.current ? (json?.astroGreeting ?? null) : null, tarot: json?.tarot ?? null, insight: json?.insight ?? null, latestTest: json?.latestTest ?? null });
      } catch {
        if (!cancelled) setWelcome({ hasPersona: false, fromAstro: false, astroQ1: null, nickname: null }); // 확인하지 못하면 테스트 없이도 답할 수 있는 일상 문구
      }
    }
    void checkPersona();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function checkOnboarding() {
      const token = await getAccessToken();
      if (!token) return;
      try {
        const res = await fetch("/api/onboarding", { headers: authHeaders(token) });
        if (!res.ok) return;
        const json = (await res.json()) as {
          completed: boolean;
          useDay?: number | null;
          nickname: string | null;
          title: string;
          answers?: Record<string, unknown>;
        };
        if (!cancelled) {
          setOnboarding({
            completed: json.completed,
            nickname: json.nickname,
            title: json.title,
            // 2026-11-24 대표님 결정: 온보딩은 팝업 없이, 쓰기 시작한 지 3일차부터 여기서 권유만 한다.
            // 2026-11-25 대표님: 온보딩 질문을 고치는 동안 채팅의 온보딩 권유를 잠시 끈다(다시 켜려면 SHOW_ONBOARDING_PROMPT = true).
            showPrompt: SHOW_ONBOARDING_PROMPT && onboardingPromptDue({ needsOnboarding: !json.completed || allOnboardingAnswersBlank(json.answers), useDay: json.useDay ?? null }),
          });
        }
      } catch {
        // 조회 실패해도 채팅 자체는 그대로 쓸 수 있어야 하므로 조용히 넘어간다(안내만 안 보임).
      }
    }
    void checkOnboarding();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isEmptyChat) return;
    let cancelled = false;
    void (async () => {
      const token = await getAccessToken();
      if (!token) return;
      try {
        const res = await fetch("/api/tasks/opening", { headers: authHeaders(token) });
        if (!res.ok) return;
        const json = (await res.json()) as { opening: CardPayload | null };
        if (!cancelled) setTaskOpening(json.opening ?? null);
      } catch {
        // 못 불러오면 평소 첫 인사만 보인다.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEmptyChat]);

  function appendMessage(role: Message["role"], content: string) {
    setMessages((prev) => [...prev, { id: nextId.current++, role, content }]);
  }

  // 완성된(이미 안전 검사를 통과한) 답변을 타이핑되듯 보여준다.
  function revealAssistantMessage(fullText: string, onDone?: () => void): number {
    const id = nextId.current++;
    setMessages((prev) => [...prev, { id, role: "assistant", content: "" }]);
    cancelReveal.current?.();
    cancelReveal.current = revealText(
      fullText,
      (partial) => {
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content: partial } : m)));
      },
      undefined,
      undefined,
      onDone,
    );
    return id;
  }

  async function send(text: string, options?: { isPersonaQuestion?: boolean; choiceId?: ChoiceId; cardPick?: CardPick }) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setInput("");
    setOtherFor(null);
    appendMessage("user", trimmed);
    setSending(true);

    try {
      const token = await getAccessToken();
      if (!token) {
        appendMessage("assistant", "로그인이 필요해요. 새로고침 후 다시 로그인해주세요.");
        return;
      }

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({
          message: trimmed,
          sessionId: sessionId.current,
          isPersonaQuestion: options?.isPersonaQuestion ?? false,
          // 맞춤 첫 인사를 본 새 대화의 첫 메시지에만(인사 문장은 서버가 다시 읽는다)
          ...(astroOpening.current && !sessionId.current && welcome?.astroGreeting && typeof testOpening !== "string" ? { opening: { from: ASTRO_OPENING_FROM, resultId: astroOpening.current.resultId } } : {}),
          ...(options?.choiceId ? { choiceId: options.choiceId } : {}),
          ...(options?.cardPick ? { cardPick: options.cardPick } : {}),
          ...(tarotResultId ? { tarotResultId } : {}),
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        appendMessage("assistant", body?.error ?? "잠시 문제가 있었어요. 다시 시도해주세요.");
        return;
      }

      const data = (await res.json()) as {
        sessionId: string;
        route: string;
        reply: string | null;
        note?: string;
        paywallBlocked?: boolean;
        sessionLimitReached?: boolean;
        followUp?: { text: string; choices: Choice[]; card?: CardPayload };
        card?: CardPayload; // 보기를 누른 요청에 대한 다음 카드/확인 카드(AI 없이 바로 옴)
        action?: { label: string; href: string };
      };
      sessionId.current = data.sessionId;
      saveActiveSessionId(data.sessionId);
      setChatPath(chatPathFor(data.sessionId));
      setSending(false); // "생각하는 중" 대신 타이핑 연출이 바로 이어지도록
      const followUp = data.followUp;
      const limitReached = data.sessionLimitReached === true;
      const replyCard = data.card;
      // 앱 안 주소(/로 시작, //로 시작하지 않음)만 버튼으로 띄운다.
      const replyAction = data.action && typeof data.action.href === "string" && /^\/(?!\/)/.test(data.action.href) ? { label: data.action.label, href: data.action.href } : undefined;
      const replyId = revealAssistantMessage(
        data.reply ?? `(개발 중) 안전 판정: ${data.route} — ${data.note ?? ""}`,
        // 답변이 다 보인 다음에 선택 안내 말풍선과 칩이 이어서 나오고(서버에는 이미 저장돼 있다),
        // 대화 상한에 도달했다면 새 대화 안내 팝업이 뜬다.
        followUp || limitReached || replyCard || replyAction
          ? () => {
              if (replyCard) setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, card: replyCard } : m)));
              if (replyAction) setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, action: replyAction } : m)));
              if (followUp) {
                setMessages((prev) => [
                  ...prev,
                  { id: nextId.current++, role: "assistant", content: followUp.text, choices: followUp.choices, card: followUp.card },
                ]);
              }
              if (limitReached) setShowSessionLimit(true);
            }
          : undefined,
      );
      if (data.paywallBlocked) setPaywallBlocked(true);
      return;
    } catch {
      appendMessage("assistant", "네트워크 문제로 응답을 받지 못했어요. 다시 시도해주세요.");
    }
    setSending(false);
  }

  function submitInput() {
    if (otherFor) void send(input, { cardPick: { cardId: otherFor, other: true } });
    else void send(input);
  }

  async function openHistory() {
    setShowHistory(true);
    setChatPath("/chat/history");
    setHistoryError(null);
    const token = await getAccessToken();
    if (!token) {
      setHistoryError("로그인 정보를 확인하지 못했어요. 새로고침해주세요.");
      return;
    }
    try {
      const res = await fetch("/api/chat/sessions", { headers: authHeaders(token) });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { sessions: SessionSummary[] };
      setSessions(data.sessions);
    } catch {
      setHistoryError("대화 목록을 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
    }
  }

  // 2026-10-01 owner 요청: "지난 대화" 목록에서 삭제 — 실제로는 소프트 삭제라 DB에는 그대로
  // 남고(owner 지정) 이 목록에서만 사라진다.
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  async function deleteSession(id: string) {
    if (deletingSessionId) return;
    setDeletingSessionId(id);
    try {
      const token = await getAccessToken();
      if (!token) return;
      const res = await fetch(`/api/chat/sessions/${id}`, { method: "DELETE", headers: authHeaders(token) });
      if (!res.ok) throw new Error();
      setSessions((prev) => prev?.filter((s) => s.sessionId !== id) ?? prev);
    } catch {
      setHistoryError("삭제하지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setDeletingSessionId(null);
    }
  }

  // 맞춤 첫 인사는 점성술에서 들어온 그 대화에서만 — 새 대화를 시작하거나 지난 대화를 열면 기본 인사로 돌아간다.
  function endAstroOpening() {
    astroOpening.current = null;
    setWelcome((w) => (w && w.astroGreeting ? { ...w, astroGreeting: null } : w));
    setTestOpening(null); // 테스트 첫 메시지도 들어온 그 대화에서만
    setLatestOpening(null);
  }

  async function loadSession(id: string) {
    if (loadingSessionId) return;
    setLoadingSessionId(id);
    try {
      const token = await getAccessToken();
      if (!token) return;
      const res = await fetch(`/api/chat/sessions/${id}`, { headers: authHeaders(token) });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
      cancelReveal.current?.();
      endAstroOpening();
      nextId.current = 1;
      setMessages(withOfferChoices(data.messages.map((m) => ({ id: nextId.current++, role: m.role, content: m.content }))));
      sessionId.current = id;
      saveActiveSessionId(id);
      setInput("");
      setShowHistory(false);
      setChatPath(chatPathFor(id));
    } catch {
      setHistoryError("대화를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
      if (!showHistory) setChatPath(chatPathFor(sessionId.current)); // 주소로 바로 연 대화를 못 불러오면 새 대화 주소로
    } finally {
      setLoadingSessionId(null);
    }
  }

  // 2026-09-28: 채팅 탭을 벗어났다 돌아오면(별도 주소라 새로 마운트됨) 나누고 있던 대화를
  // 자동으로 이어서 보여준다.
  useEffect(() => {
    let savedId: string | null = null;
    try {
      savedId = localStorage.getItem(ACTIVE_SESSION_KEY);
    } catch {
      // localStorage를 못 읽으면 그냥 새 대화로 시작한다.
    }
    // 점성술에서 막 들어왔으면 이어 보던 대화 대신 새 대화로 시작한다(맞춤 첫 인사로 시작하려고).
    // 주소의 ?from=astro는 지워서, 새로고침하거나 공유해도 다시 적용되지 않게 한다(이 화면의 상태는 이미 읽어 둠).
    if (astroOpening.current) {
      savedId = null;
      saveActiveSessionId(null);
      try {
        window.history.replaceState(window.history.state, "", window.location.pathname);
      } catch {
        // 주소를 못 바꿔도 동작에는 지장 없다.
      }
    }
    // loadSession은 그 안에서 setState를 곧바로 호출하므로, 이펙트 본문에서 직접 부르지 않고
    // 마이크로태스크로 한 틱 미룬다(react-hooks/set-state-in-effect 회피).
    // 타로에서 막 넘어왔으면 이어 보던 대화 대신 새 대화로 시작한다 — 맞춤 첫 인사가 보이고, 새 대화가 그 타로 결과를 참고하도록.
    // 2026-11-25: 주소로 연 대화(/chat/<id>)가 있으면 그 대화, 지난 대화 목록 주소(/chat/history)면 목록을 연다.
    if (initialSessionId) savedId = initialSessionId;
    if (savedId && !tarotResultId && !testSrc) void Promise.resolve().then(() => loadSession(savedId));
    else if (!openHistoryOnMount) setChatPath("/chat");
    if (openHistoryOnMount) void Promise.resolve().then(() => openHistory());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectSuggestedQuestion(q: { id: string; text: string }) {
    setShowSuggested(false);
    // 성향 질문 목록에서 고른 것만 성향 질문 방식으로 보낸다(그 외는 일반 대화).
    void send(q.text, { isPersonaQuestion: SUGGESTED_QUESTION_GROUPS.some((g) => g.questions.some((x) => x.id === q.id)) });
  }

  function resetChat() {
    endAstroOpening();
    setMessages([]);
    setInput("");
    sessionId.current = null;
    saveActiveSessionId(null);
    setChatPath("/chat");
    // 새 대화도 가장 최근 테스트 기준 첫 메시지로(이 기기에 저장해 둔 글 — 없으면 고정 인사)
    const lt = welcome?.latestTest;
    if (lt) {
      try {
        setLatestOpening(localStorage.getItem(`ssol.latestOpening:${lt.key}`));
      } catch {
        /* 고정 인사 */
      }
    }
  }

  // 2026-11-24 대표님 결정: "이번 대화를 기억해 둘까요?"를 묻지 않고, 새 대화를 시작할 때 지금 대화를 자동으로 기억한다(약관 제17조 2항 — 이전 대화 이어가기·맞춤 제안).
  // 위기·폭력 메시지는 서버 요약에서 빠진다(lib/memory/summarize.ts). 저장은 뒤에서 하고(keepalive) 새 대화는 바로 시작한다 — 실패해도 새 대화에는 영향 없음.
  async function rememberSession(id: string) {
    try {
      const token = await getAccessToken();
      if (!token) return;
      void fetch("/api/memory", { method: "POST", headers: authHeaders(token), body: JSON.stringify({ sessionId: id }), keepalive: true }).catch(() => undefined);
    } catch {
      // 기억 저장은 부가 기능이라 실패해도 조용히 넘어간다.
    }
  }

  // 2026-11-25 대표님: 채팅은 기존처럼 흰 바탕이 기본, 위 버튼으로 어두운 화면(앱의 밤하늘 색)으로 바꾼다. 이 기기에 기억한다.
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem(CHAT_DARK_KEY) === "1";
    } catch {
      return false;
    }
  });
  function toggleDark() {
    setDark((d) => {
      try {
        window.localStorage.setItem(CHAT_DARK_KEY, d ? "0" : "1");
      } catch {
        /* 기억은 못 해도 지금 화면은 바뀐다 */
      }
      return !d;
    });
  }

  function requestNewChat() {
    if (messages.length && sessionId.current) void rememberSession(sessionId.current);
    resetChat();
  }

  return (
    // 밝은 화면이면 .ssol-day로 앱 틀의 밤하늘 색을 끄고 예전 흰 바탕 그대로(app/globals.css)
    <div className={`${dark ? "" : "ssol-day "}flex h-full w-full flex-col bg-white`}>
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        {/* 2026-09-28: owner 확인 후 채팅 헤더를 "쏘웰라"로 변경(첫 화면에서 이 이름으로
            AI를 소개하므로) — 화면 안 대화 로직·API 이름 등은 그대로, 라벨만 바꾼 것. */}
        <p className="text-[15px] font-medium text-foreground">쏘웰라 AI</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleDark}
            aria-pressed={dark}
            aria-label={dark ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기"}
            title={dark ? "밝은 화면" : "어두운 화면"}
            className="grid h-[34px] w-[34px] place-items-center rounded-full border border-line text-foreground active:bg-background"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {dark ? (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
                </>
              ) : (
                <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
              )}
            </svg>
          </button>
          <button
            type="button"
            onClick={openHistory}
            className="rounded-full border border-line px-3 py-1.5 text-sm font-medium text-foreground active:bg-background"
          >
            지난 대화
          </button>
          <button
            type="button"
            onClick={requestNewChat}
            className="rounded-full border border-navy px-3 py-1.5 text-sm font-medium text-navy active:bg-navy-soft"
          >
            새 대화
          </button>
        </div>
      </header>

      <main className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {testOpening === "pending" || (!testOpening && latestOpening === "pending") ? (
          <div className="flex justify-start" aria-label="쏘웰라 AI가 첫 메시지를 쓰고 있어요">
            <div className="rounded-2xl bg-navy-soft px-4 py-2.5 text-[20px] leading-6 text-navy" aria-hidden="true">
              <span className="ssol-thinking-dot">·</span>
              <span className="ssol-thinking-dot" style={{ animationDelay: "150ms" }}>·</span>
              <span className="ssol-thinking-dot" style={{ animationDelay: "300ms" }}>·</span>
            </div>
          </div>
        ) : (
          // 2026-11-27 대표님: 말투가 딱딱하다는 이야기 — 처음 인사에 별가루 하나(lib/chat/sparkle.ts)
          (() => {
            const greet = testOpening ?? (typeof latestOpening === "string" ? latestOpening : welcome ? welcomeGreeting(welcome) : DEFAULT_GREETING);
            return <Bubble role="assistant" content={withSparkle(greet, pickSparkle(greet))} />;
          })()
        )}
        {/* 2026-11-25 대표님: 다시 들어온 새 대화 첫 화면에 지난 대화에서 비친 마음을 알려 준다(고민 타파 카드와 같은 문장). 테스트에서 막 넘어온 맞춤 인사가 있으면 그 인사만. */}
        {isEmptyChat && welcome?.insight && !testSrc && !welcome.tarot && !welcome.astroGreeting && <Bubble role="assistant" content={`${boardInsightLeadIn(welcome.nickname)}\n\n${welcome.insight}`} />}
        {onboarding && onboarding.showPrompt && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl bg-navy-soft px-4 py-2.5 text-[15px] leading-6 text-foreground">
              <p>
                온보딩 테스트를 하고 오시면 {onboarding.nickname ?? "회원"}님께 더 맞춤화된 답변을 받으실 수 있어요.
              </p>
              <p className="mt-1">온보딩 없어도 대화는 이어나갈 수 있어요.</p>
              <button
                type="button"
                onClick={() => router.push("/onboarding/1?back=/chat")}
                className="mt-2 rounded-full bg-navy px-3 py-1.5 text-[13px] font-medium text-white"
              >
                온보딩 테스트 하기
              </button>
            </div>
          </div>
        )}
        {messages.length === 0 && taskOpening && (
          <div className="space-y-2">
            <Bubble role="assistant" content={taskOpening.text} />
            {!sending && (
              <CardChoices
                card={taskOpening}
                disabled={sending}
                onPick={(pick, label) => {
                  // 물음을 대화에 남기고(서버도 같은 문장을 첫 쏘웰라 말로 저장한다) 답을 보낸다.
                  const op = taskOpening;
                  setTaskOpening(null);
                  setMessages((prev) => [...prev, { id: nextId.current++, role: "assistant", content: op.text }]);
                  void send(label, { cardPick: pick });
                }}
                onOther={() => undefined}
              />
            )}
          </div>
        )}
        {messages.length === 0 && starterChips.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pl-1">
            {starterChips.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => void send(q.text, { isPersonaQuestion: starter.persona })}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-[12.5px] text-foreground active:border-navy active:text-navy"
              >
                {q.text}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={m.id} className="space-y-2">
            <Bubble role={m.role} content={m.content} />
            {m.action && (
              <div className="pl-1">
                <Link href={m.action.href} className="inline-block rounded-full bg-navy px-3 py-1.5 text-[13px] font-medium text-white">
                  {m.action.label}
                </Link>
              </div>
            )}
            {m.card && i === messages.length - 1 && !sending && (
              <CardChoices
                card={m.card}
                disabled={sending}
                onPick={(pick, label) => void send(label, { cardPick: pick })}
                onOther={(cardId) => { setOtherFor(cardId); inputRef.current?.focus(); }}
              />
            )}
            {m.choices && i === messages.length - 1 && !sending && (
              <div className="flex flex-wrap gap-1.5 pl-1">
                {m.choices.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void send(c.label, { choiceId: c.id })}
                    className="rounded-full border border-navy bg-white px-3.5 py-2 text-[13px] font-medium text-navy active:bg-navy-soft"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {sending && <ThinkingBubble />}
        <div ref={endRef} />
      </main>

      {paywallBlocked ? (
        <TrialPaywallOverlay trialDays={trialDays} />
      ) : (
        <footer className="border-t border-line bg-white px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submitInput();
            }}
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                // 한글 입력 중(조합 중)에는 Enter를 전송으로 처리하지 않음
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submitInput();
                }
              }}
              ref={inputRef}
              rows={1}
              maxLength={1000}
              placeholder={otherFor ? "떠오르는 다른 이유를 적어주세요" : "마음에 있는 이야기를 적어주세요"}
              aria-label="메시지 입력"
              disabled={sending}
              // 2026-10-01 owner 요청: placeholder가 좁은 입력창 폭(옆에 "추천 질문"·"보내기"
              // 버튼이 있어서) 때문에 2줄로 잘려 보였다 — 1단계(15->14px) 줄여도 여전히
              // 2줄이라 1단계 더(14->13px) 줄였다. 13px에서도 여전히 2줄로 넘치긴 하지만
              // (글자 수 자체가 길어서 버튼 폭을 더 줄이지 않는 한 완전히 1줄로는 안 들어감),
              // 입력한 실제 텍스트 크기(text-[15px])는 그대로 두고 placeholder:text-[13px]로
              // placeholder에만 적용했다.
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-background px-4 py-2.5 text-[15px] leading-6 outline-none placeholder:text-[13px] focus:border-navy disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowSuggested(true)}
              className="h-11 shrink-0 rounded-2xl border border-line px-3 text-sm font-medium text-foreground active:bg-background"
            >
              추천 질문
            </button>
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="h-11 shrink-0 rounded-2xl bg-navy px-4 text-sm font-medium text-white disabled:opacity-40"
            >
              보내기
            </button>
          </form>
          {/* 2026-09-22 결정: 위기 연락처 상시 노출 대신 브랜드 비전 문구로 교체(사용자 요청).
              실제 위기 감지 시 안내(109, 1577-0199 등)는 그 상황의 답변 자체에 그대로 포함된다. */}
          <p className="mt-2 text-center text-[11px] italic leading-4 text-slate-400">SSOL — 삶의 파도를 유영하는 힘</p>
        </footer>
      )}

      {showHistory && (
        <div className="ssol-day fixed inset-0 z-10 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-2xl bg-white sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-[15px] font-medium text-foreground">지난 대화</p>
              <button
                type="button"
                onClick={() => {
                  setShowHistory(false);
                  setChatPath(chatPathFor(sessionId.current));
                }}
                aria-label="닫기"
                className="rounded-full px-2 py-1 text-slate-500"
              >
                닫기
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {historyError && <p className="text-[13px] text-red-600">{historyError}</p>}
              {!historyError && sessions === null && (
                <p className="py-6 text-center text-[13px] text-slate-400">불러오는 중…</p>
              )}
              {!historyError && sessions?.length === 0 && (
                <p className="py-6 text-center text-[13px] text-slate-400">아직 나눈 대화가 없어요.</p>
              )}
              {sessions && sessions.length > 0 && (
                <div className="divide-y divide-line rounded-xl border border-line">
                  {sessions.map((s) => (
                    <div key={s.sessionId} className="flex items-center gap-2 px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => loadSession(s.sessionId)}
                        disabled={loadingSessionId === s.sessionId}
                        className="min-w-0 flex-1 text-left disabled:opacity-60"
                      >
                        <p className="text-[12px] text-slate-400">{formatSessionDate(s.startedAt)}</p>
                        <p className="mt-0.5 truncate text-[14px] leading-5 text-foreground">
                          {s.topicTag ?? "(내용 없음)"}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSession(s.sessionId)}
                        disabled={deletingSessionId === s.sessionId}
                        className="shrink-0 rounded-full px-2.5 py-1.5 text-[12.5px] text-red-500 disabled:opacity-40"
                      >
                        {deletingSessionId === s.sessionId ? "삭제 중…" : "삭제"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showSessionLimit && (
        <div className="ssol-day fixed inset-0 z-10 flex items-center justify-center bg-black/40 px-6">
          <div className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-lg">
            {/* 2026-10-01 owner 하드룰: 모든 팝업은 우측 상단에 닫기 버튼이 있어야 한다. */}
            <div className="flex items-start justify-between">
              <p className="text-[15px] font-medium leading-6 text-foreground">새로운 대화로 시작해보세요</p>
              <button
                type="button"
                onClick={() => setShowSessionLimit(false)}
                aria-label="닫기"
                className="shrink-0 text-[12px] text-slate-400"
              >
                닫기
              </button>
            </div>
            <p className="mt-1.5 text-[13px] leading-5 text-slate-500">
              원활한 대화를 위해 새로운 대화로 다시 시작해보세요. 지금까지의 대화는 &lsquo;지난 대화&rsquo;에서 다시 볼 수 있어요.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  setShowSessionLimit(false);
                  requestNewChat();
                }}
                className="h-10 w-full rounded-xl bg-navy text-sm font-medium text-white"
              >
                새 대화 시작
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuggested && (
        <div className="ssol-day fixed inset-0 z-10 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-2xl bg-white sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-[15px] font-medium text-foreground">추천 질문</p>
              <button
                type="button"
                onClick={() => setShowSuggested(false)}
                aria-label="닫기"
                className="rounded-full px-2 py-1 text-slate-500"
              >
                닫기
              </button>
            </div>
            <p className="px-4 pt-3 text-[12px] leading-5 text-slate-500">
              {hasPersona
                ? "웰니스 유형(성향) 테스트 결과를 바탕으로 답해요."
                : "요즘 마음에 걸리는 이야기를 골라 보내 보세요. 편하게 이어서 말씀해 주시면 돼요."}
            </p>
            <div className="flex-1 overflow-y-auto px-4 pb-4">
              {suggestedGroups.map((group) => (
                <div key={group.title} className="mt-4">
                  <p className="text-[12px] font-medium text-slate-400">{group.title}</p>
                  <div className="mt-1.5 divide-y divide-line rounded-xl border border-line">
                    {group.questions.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => selectSuggestedQuestion(q)}
                        className="block w-full px-3.5 py-3 text-left text-[14px] leading-5 text-foreground active:bg-background"
                      >
                        {q.text}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function Bubble({ role, content, muted }: { role: "user" | "assistant"; content: string; muted?: boolean }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] leading-6 ${
          isUser ? "bg-navy text-white" : "bg-navy-soft text-foreground"
        } ${muted ? "opacity-60" : ""}`}
      >
        {content}
      </div>
    </div>
  );
}
