"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import HelpResources from "@/components/help/HelpResources";
import { getAccessToken } from "@/lib/supabase/browser";
import { authHeaders } from "@/lib/supabase/authHeaders";
import CustomerFeedbackModal from "./CustomerFeedbackModal";
import PasswordConfirmModal from "./PasswordConfirmModal";
import { HELP_RESOURCES } from "@/lib/safety/safetyReplyData";

// 안내 문구의 '마들랜' 링크 — 도움받을 곳 목록과 같은 주소를 쓴다(한 곳만 고치면 되게).
const MADLAN_URL = HELP_RESOURCES.find((r) => r.res_id === "HR-06")?.url ?? "https://pf.kakao.com/_DAxbYG";
import MyInfoEditModal, { type MyInfo } from "./MyInfoEditModal";
import { MYPAGE_PANEL_PATH, isVerifiedRecently, type MyPagePanel } from "@/lib/mypage/panels";

// 비밀번호를 다시 확인한 때(이 탭에서만 — sessionStorage). 정보 수정·탈퇴 주소를 바로 열 때 확인 화면을 건너뛸지 본다.
const VERIFIED_KEY = "ssol.infoVerifiedAt";
function readVerifiedAt(): number | null {
  try {
    const v = Number(window.sessionStorage.getItem(VERIFIED_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}
const verifiedRecently = () => isVerifiedRecently(readVerifiedAt(), Date.now());
function markVerified() {
  try {
    window.sessionStorage.setItem(VERIFIED_KEY, String(Date.now()));
  } catch {
    /* 저장소를 못 쓰면 다음에 다시 확인 */
  }
}
import type { TestGroup } from "@/lib/mypage/testTypes";
import SiteFooter from "@/components/SiteFooter";

type MyPageData = MyInfo & { gender: string | null; hasPassword: boolean };

// "YYYY-MM-DDTHH:mm:ss+00:00" -> "YYYY.MM.DD" (표시용)
function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

// "YYYY-MM-DD" -> "YYYY년 M월 D일" (표시용)
function formatBirthDate(birthDate: string | null): string {
  if (!birthDate) return "미설정";
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y || !m || !d) return birthDate;
  return `${y}년 ${m}월 ${d}일`;
}

// ISO 타임스탬프 -> "YYYY년 M월 D일" (표시용)
function formatDateTimeKR(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 2026-09-28 owner 요청: 마이페이지에서 이용권 상태를 볼 수 있게 한다.
type BillingStatus = {
  allowed: boolean;
  reason: "entitlement" | "trial" | "expired";
  trialEndsAt: string;
  entitlementExpiresAt: string | null;
  // 2026-10-01: 심층보고서 보유 여부로 7일/3일 갈리는 실제 무료체험 일수.
  trialDays: number;
};

// nested(2026-11-24): '내 정보'·'내 테스트' 묶음 안의 항목 — 들여 쓰고 글자를 조금 작게.
function SectionRow({
  title,
  open,
  onToggle,
  children,
  nested = false,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  nested?: boolean;
}) {
  return (
    <div className={nested ? "border-t border-line bg-background/40" : "border-b border-line"}>
      <button type="button" onClick={onToggle} className={`flex w-full items-center justify-between py-3.5 text-left ${nested ? "pl-7 pr-4" : "px-4"}`}>
        <span className={nested ? "text-[14px] text-foreground" : "text-[15px] font-medium text-foreground"}>{title}</span>
        <span className="text-[13px] text-slate-400">{open ? "접기" : "보기"}</span>
      </button>
      {open && <div className={`pb-4 text-[14px] leading-6 text-slate-600 ${nested ? "pl-7 pr-4" : "px-4"}`}>{children}</div>}
    </div>
  );
}

// 2026-11-24 대표님 요청: 여러 줄을 묶음으로 — 접어 두고, 펼치면 안의 항목(각자 다시 접고 펼침)이 나온다.
function GroupRow({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="border-b border-line">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between px-4 py-3.5 text-left">
        <span className="text-[15px] font-medium text-foreground">{title}</span>
        <span className="text-[13px] text-slate-400">{open ? "접기" : "보기"}</span>
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

export default function MyPageTab({ panel = null }: { panel?: MyPagePanel | null } = {}) {
  const router = useRouter();
  const [data, setData] = useState<MyPageData | null>(null);
  // 2026-10-17: 테스트 종류별 결과 그룹(디저트·점성술·앞으로 추가될 테스트). null이면 아직/불러오지 못함.
  const [testGroups, setTestGroups] = useState<TestGroup[] | null>(null);
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<"type" | "insights" | "info" | "billing" | "onboarding" | "counselor" | "community" | "feedback" | "help" | null>(null);
  const [group, setGroup] = useState<"me" | "tests" | null>(null); // 2026-11-24: '내 정보'·'내 테스트' 묶음
  const helpOpenedRef = useRef(false);

  // 내 정보 확인 — 2026-09-25: 개별 필드 편집 대신, 비밀번호 재확인 후 통합 수정 화면을 연다.
  // 고객의 의견 — 2026-10-01 신설: 건의/제안을 받아 접수만 해둔다(owner가 수동 확인).
  // 2026-11-25 대표님 "마이페이지 팝업도 다 주소 나눠줘": 팝업은 각자 주소(lib/mypage/panels.ts)이고, 어느 팝업이 떠 있는지는 주소(panel)가 정한다.
  // 열기는 그 주소로 이동, 닫기는 /mypage로(뒤로 가기로 다시 열리지 않게 replace).
  const openPanel = (p: MyPagePanel) => router.push(MYPAGE_PANEL_PATH[p]);
  const closePanel = (to: string = "/mypage") => router.replace(to);
  const showFeedback = panel === "feedback";
  const showPasswordConfirm = panel === "verify";
  // 정보 수정·탈퇴 주소로 바로 들어왔으면 이 탭에서 10분 안에 비밀번호를 확인했는지 본다(카카오·네이버 계정은 비밀번호가 없어 바로).
  const needsVerify = (panel === "info" || panel === "withdraw") && !!data && data.hasPassword !== false && !verifiedRecently();
  const showInfoEdit = (panel === "info" || panel === "withdraw") && !!data && !needsVerify;
  useEffect(() => {
    if (needsVerify) router.replace(MYPAGE_PANEL_PATH.verify);
  }, [needsVerify, router]);

  // 2026-11-18: 채팅의 "마이페이지로 가기" 버튼(/mypage#help)으로 들어오면 '도움받을 곳'으로 바로 이동한다.
  // 위쪽 내용이 데이터를 불러온 뒤 늘어나므로, 데이터가 바뀐 뒤에도 한 번 더 맞춘다.
  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash !== "#help") return;
    const t = setTimeout(() => {
      // 접혀 있는 '도움받을 곳'을 한 번만 펼쳐서 보여 준다(데이터가 다시 불러와져도 사용자가 접은 것을 다시 펴지 않게).
      if (!helpOpenedRef.current) { helpOpenedRef.current = true; setOpen("help"); }
      document.getElementById("help")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => clearTimeout(t);
  }, [data, testGroups, billing]);

  // 2026-09-26: 다른 창(심리테스트 사이트)에서 테스트를 마치고 이 앱으로 돌아오면 자동으로 다시
  // 불러온다 — 탭은 계속 마운트돼 있어서 마운트 시 1회 조회만으로는 새 결과가 반영되지 않았다.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const token = await getAccessToken();
      if (!token) {
        if (!cancelled) setError("로그인 정보를 확인하지 못했어요. 새로고침해주세요.");
        return;
      }
      try {
        // 테스트 결과 목록은 따로 불러온다 — 실패해도 마이페이지의 나머지(내 정보·이용권)는 그대로 뜨게.
        const testsPromise = fetch("/api/mypage/tests", { headers: authHeaders(token), cache: "no-store" })
          .then(async (res) => (res.ok ? ((await res.json()) as { groups: TestGroup[] }).groups : null))
          .catch(() => null);
        const [infoRes, billingRes] = await Promise.all([
          fetch("/api/mypage", { headers: authHeaders(token), cache: "no-store" }),
          fetch("/api/billing/status", { headers: authHeaders(token), cache: "no-store" }),
        ]);
        if (!infoRes.ok || !billingRes.ok) throw new Error();
        const json = (await infoRes.json()) as MyPageData;
        const billingJson = (await billingRes.json()) as BillingStatus;
        const groups = await testsPromise;
        if (!cancelled) {
          setData(json);
          setTestGroups(groups);
          setBilling(billingJson);
          setError(null);
        }
      } catch {
        if (!cancelled) setError("정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
      }
    }
    void load();
    function onVisible() {
      if (document.visibilityState === "visible") void load();
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  function applyInfoUpdate(next: Partial<MyInfo>) {
    setData((prev) => (prev ? { ...prev, ...next } : prev));
  }

  // 2026-09-28: "대표 유형으로 선택" — 홈 화면/채팅이 이 응시 기록을 쓰도록 고정한다.
  const [settingPrimaryId, setSettingPrimaryId] = useState<string | null>(null);
  async function selectPrimary(resultId: string) {
    if (settingPrimaryId) return;
    setSettingPrimaryId(resultId);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error();
      const res = await fetch("/api/mypage/primary-type", {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({ resultId }),
      });
      if (!res.ok) throw new Error();
      // 대표 유형은 디저트 테스트만의 개념이라 그 그룹에서만 표시를 바꾼다.
      setTestGroups(
        (prev) =>
          prev?.map((g) =>
            g.key === "dessert"
              ? { ...g, items: g.items?.map((r) => (r.primary ? { ...r, primary: { isPrimary: r.id === resultId } } : r)) ?? null }
              : g,
          ) ?? prev,
      );
    } catch {
      setError("대표 유형 지정에 실패했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setSettingPrimaryId(null);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <header className="border-b border-line px-4 py-3">
        <p className="text-[15px] font-medium text-foreground">마이페이지</p>
      </header>

      {error && <p className="px-4 pt-4 text-[13px] text-red-600">{error}</p>}

      {data && (
        <div className="flex-1">
          {/* 2026-11-25 대표님: "최근 나눈 대화를 보면, 이런 마음이 보여요." 카드는 마이페이지에서 빼고 고민 타파 제목 아래와 채팅(새 대화 첫 화면)으로 옮김. */}
          <GroupRow title="내 정보" open={group === "me"} onToggle={() => setGroup(group === "me" ? null : "me")}>
            <SectionRow nested title="내 정보 확인" open={open === "info"} onToggle={() => setOpen(open === "info" ? null : "info")}>
              <dl className="space-y-2">
                <div className="flex justify-between">
                  <dt className="text-slate-400">이름(실명)</dt>
                  <dd>{data.displayName ?? "미설정"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">닉네임</dt>
                  <dd>{data.nickname ?? "미설정"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">생년월일</dt>
                  <dd>{formatBirthDate(data.birthDate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">이메일</dt>
                  <dd>{data.email ?? "-"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">휴대전화번호</dt>
                  <dd>{data.phone ?? "미설정"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="shrink-0 text-slate-400">주소</dt>
                  <dd className="text-right">{data.address ?? "미설정"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">마케팅 정보 활용 동의</dt>
                  <dd>{data.marketingConsent ? "동의함" : "동의 안 함"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">AI 서비스 개선(모델 학습) 활용 동의</dt>
                  <dd className="shrink-0">{data.aiTrainingConsent ? "동의함" : "동의 안 함"}</dd>
                </div>
                {data.gender && (
                  <div className="flex justify-between">
                    <dt className="text-slate-400">성별</dt>
                    <dd>{data.gender === "female" ? "여성" : data.gender === "male" ? "남성" : data.gender}</dd>
                  </div>
                )}
              </dl>
              <button
                type="button"
                onClick={() => {
                  // 2026-09-28 버그 수정: 카카오/네이버로 가입한 사용자는 비밀번호 자체가 없어서
                  // 재확인 단계를 통과할 방법이 없었다(항상 실패) — 그런 계정은 비밀번호 확인
                  // 없이 바로 수정 화면으로 보낸다. 세션이 이미 그 provider의 최근 로그인으로
                  // 확인된 상태라, 이메일/비밀번호 계정과 동등한 수준의 확인이라고 본다.
                  openPanel(data && !data.hasPassword ? "info" : "verify");
                }}
                className="mt-3 h-10 rounded-xl bg-navy px-4 text-[14px] font-medium text-white"
              >
                정보 수정
              </button>
            </SectionRow>
            <SectionRow nested title="이용권 정보" open={open === "billing"} onToggle={() => setOpen(open === "billing" ? null : "billing")}>
              {billing && (
                <>
                  {billing.reason === "entitlement" ? (
                    <p>
                      이용권 이용 중이에요.
                      {billing.entitlementExpiresAt ? ` (만료일: ${formatDateTimeKR(billing.entitlementExpiresAt)})` : " (만료일 없음)"}
                    </p>
                  ) : (
                    <p>
                      채팅 무료체험 만료일: {formatDateTimeKR(billing.trialEndsAt)} (쏘웰라 AI에 처음 들어온 날로부터 +{billing.trialDays}일,
                      그날 포함 — 심층보고서가 있으면 7일, 없으면 3일이에요)
                    </p>
                  )}
                  <p className="mt-1.5 text-slate-500">만료 이후에도 기존 대화내역과 심층 보고서는 볼 수 있어요.</p>
                  <button
                    type="button"
                    onClick={() => router.push("/pricing")}
                    className="mt-3 h-10 rounded-xl bg-navy px-4 text-[14px] font-medium text-white"
                  >
                    웰니스 채팅 구독하기
                  </button>
                </>
              )}
            </SectionRow>
          </GroupRow>

          <GroupRow title="내 테스트" open={group === "tests"} onToggle={() => setGroup(group === "tests" ? null : "tests")}>
            <SectionRow nested title="테스트 결과 열람하기" open={open === "type"} onToggle={() => setOpen(open === "type" ? null : "type")}>
              {/* 2026-10-17 owner 요청: 큰 분류 "테스트 결과 열람하기" 아래에 테스트 종류별 소제목 + 결과 목록(디저트 → 점성술 순).
                  어떤 종류가 있는지는 서버의 lib/mypage/testRegistry.ts가 정한다 — 새 테스트는 거기에 등록하면 여기에 자동으로 나온다. */}
              {testGroups === null && <p>테스트 결과를 불러오지 못했어요. 잠시 후 다시 확인해주세요.</p>}
              {testGroups?.map((g, gi) => (
                <div key={g.key} className={gi > 0 ? "mt-6" : ""}>
                  <p className="mb-2.5 text-[17px] font-bold text-foreground">{g.title}</p>
                  {g.items && g.items.length > 0 ? (
                    <div className="divide-y divide-line rounded-xl border border-line">
                      {g.items.map((r) => (
                        <div key={r.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                          <div className="min-w-0">
                            <p className="text-[12px] text-slate-400">{formatShortDate(r.createdAt)}</p>
                            <p className="mt-0.5 truncate text-[14px] font-medium text-foreground">
                              {r.title}
                              {r.badge && <span className="ml-1.5 text-[11px] font-normal text-navy">{r.badge}</span>}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {r.primary &&
                              (r.primary.isPrimary ? (
                                <span className="rounded-full bg-navy-soft px-3 py-1.5 text-[12px] font-medium text-navy">대표 유형</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => selectPrimary(r.id)}
                                  disabled={settingPrimaryId === r.id}
                                  className="rounded-full border border-line px-3 py-1.5 text-[12px] font-medium text-slate-500 active:bg-background disabled:opacity-60"
                                >
                                  대표 유형으로 선택
                                </button>
                              ))}
                            {r.open.external ? (
                              <a
                                href={r.open.href}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-full border border-navy px-3 py-1.5 text-[13px] font-medium text-navy active:bg-navy-soft"
                              >
                                {r.open.label}
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => router.push(r.open.href)}
                                className="rounded-full border border-navy px-3 py-1.5 text-[13px] font-medium text-navy active:bg-navy-soft"
                              >
                                {r.open.label}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <p>{g.items === null ? "이 테스트 결과를 불러오지 못했어요. 잠시 후 다시 확인해주세요." : g.emptyMessage}</p>
                      <a
                        href={g.start.href}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-block rounded-xl bg-navy px-4 py-2.5 text-[14px] font-medium text-white"
                      >
                        {g.start.label}
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </SectionRow>
            <SectionRow
              nested
              title="온보딩 답변 수정"
              open={open === "onboarding"}
              onToggle={() => setOpen(open === "onboarding" ? null : "onboarding")}
            >
              <p>가입 직후 답했던 생활·취향 질문을 다시 확인하거나 바꿀 수 있어요. 바뀐 내용은 다음 날 추천부터 반영돼요.</p>
              <button
                type="button"
                onClick={() => router.push("/onboarding/1?back=/mypage")}
                className="mt-3 h-10 rounded-xl bg-navy px-4 text-[14px] font-medium text-white"
              >
                답변 수정하기
              </button>
            </SectionRow>
          </GroupRow>


          {/* 2026-11-30 대표님: 쏠마을(익명 커뮤니티) 메뉴 */}
          <SectionRow
            title="쏠마을"
            open={open === "community"}
            onToggle={() => setOpen(open === "community" ? null : "community")}
          >
            <p>사주, 별자리, 타로, 일상 고민을 캐릭터 이름으로 익명으로 나누는 쏘웰라 AI 커뮤니티예요.</p>
            <Link href="/community" className="mt-3 inline-flex h-10 items-center rounded-xl bg-navy px-4 text-[14px] font-medium text-white">
              쏠마을 가기
            </Link>
          </SectionRow>
          <SectionRow
            title="웰니스 상담 신청하기"
            open={open === "counselor"}
            onToggle={() => setOpen(open === "counselor" ? null : "counselor")}
          >
            <p>전문 상담사와의 면담·세션을 신청할 수 있어요. 프로그램, 날짜, 가능한 시간을 골라 신청서를 작성해주세요.</p>
            <button
              type="button"
              onClick={() => router.push("/session-reserve")}
              className="mt-3 h-10 rounded-xl bg-navy px-4 text-[14px] font-medium text-white"
            >
              상담 예약 신청하기
            </button>
          </SectionRow>
          {/* 2026-11-25(요청문 v1.9.4 13-5·14-5장): "웰니스 상담 신청하기" 바로 아래 사운드 배스 배너 — 손글씨 그림을 그대로(글자가 그림 안이라 대체 글 필수). 줄을 펼치지 않아도 늘 보인다. */}
          <div className="px-4 pb-4 pt-1">
            <Link href="/soundbath" className="block overflow-hidden rounded-2xl">
              <Image
                src="/soundbath/banner.webp"
                alt="소근소근 사운드배스 해보실래요? 마음이 편해지는 해달의 사운드배스"
                width={1200}
                height={400}
                unoptimized
                className="h-auto w-full"
              />
            </Link>
          </div>
        </div>
      )}

      {/* 2026-11-18 CSO 결정: 대화에는 전화번호를 넣지 않고 "마이페이지로 가기" 버튼이 이곳(#help)을 가리킨다(들어오면 펼쳐 둔다).
          같은 날 대표님 요청: 다른 항목처럼 접어 두고, 대신 아래 안내 문구(마들랜 링크 포함)는 늘 보이게 한다. */}
      {/* 2026-11-24 대표님 요청: '도움받을 곳'은 줄 대신 맨 아래 쏘웰라 소개 옆 링크로. 채팅 안전 응답의 "마이페이지로 가기"(/mypage#help)와
          아래 안내 문구·하단 링크로 들어오면 이 자리에 펼쳐 보여 준다(CSO 11-18 결정 그대로 — 마이페이지에서 언제든 찾을 수 있게). */}
      <div id="help" className="scroll-mt-4">
        {open === "help" && (
          <div className="border-t border-line px-4 py-4 text-[14px] leading-6 text-slate-600">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[15px] font-medium text-foreground">도움받을 곳</p>
              <button type="button" onClick={() => setOpen(null)} className="text-[13px] text-slate-400">접기</button>
            </div>
            <p className="mb-3 text-[13px] leading-5 text-slate-500">혼자 감당하기 벅찬 순간에 바로 이야기할 수 있는 곳이에요. 언제든 여기서 찾을 수 있어요.</p>
            <HelpResources compact />
            <Link href="/help" className="mt-3 inline-block text-[13px] text-navy underline underline-offset-2">
              도움받을 곳 자세히 보기
            </Link>
          </div>
        )}
      </div>
      <p className="px-4 pt-4 text-[12px] leading-5 text-slate-600">
        쏘웰라 AI는 일상의 고민과 생각을 편하게 털어놓는 공간입니다. 우리 서비스는 진료 또는 진단을 대신할 수 없기 때문에 더 큰 힘듦과 불안을 느끼는 분들께는
        부족할 수 있어요. 쏘웰라 AI가 해결하기 어려운 고민을 가진 분께는 한국생명존중희망재단에서 운영하는 &lsquo;
        <a href={MADLAN_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          마들랜
        </a>
        &rsquo;을 비롯한 상담처를 권해드립니다. 이외의 자세한 상담처는 &lsquo;
        <button type="button" onClick={() => setOpen("help")} className="underline underline-offset-2">
          도움받을 곳
        </button>
        &rsquo;에서 참고해주세요. 감사합니다.
      </p>

      {/* 2026-11-03 owner 요청: 로그인 뒤 화면 하단에도 사업자 정보(통신판매업신고번호 포함). */}
      <div className="px-4 pb-6">
        {/* 2026-11-24 대표님 요청: '고객의 의견'·'도움받을 곳'은 맨 아래 쏘웰라 소개 옆으로. */}
        <SiteFooter
          extra={
            <>
              {" · "}
              <button type="button" onClick={() => openPanel("feedback")} className="text-navy underline">
                고객의 의견
              </button>
              {" · "}
              <button
                type="button"
                onClick={() => {
                  setOpen("help");
                  setTimeout(() => document.getElementById("help")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                }}
                className="text-navy underline"
              >
                도움받을 곳
              </button>
            </>
          }
        />
      </div>

      {showFeedback && <CustomerFeedbackModal onClose={() => closePanel()} />}


      {showPasswordConfirm && data?.email && (
        <PasswordConfirmModal
          email={data.email}
          onConfirmed={() => {
            markVerified();
            closePanel(MYPAGE_PANEL_PATH.info);
          }}
          onCancel={() => closePanel()}
        />
      )}

      {showInfoEdit && data && (
        <MyInfoEditModal
          info={data}
          onClose={() => closePanel()}
          onSaved={applyInfoUpdate}
          withdrawOpen={panel === "withdraw"}
          onWithdrawOpenChange={(o) => (o ? openPanel("withdraw") : closePanel(MYPAGE_PANEL_PATH.info))}
        />
      )}
    </div>
  );
}
