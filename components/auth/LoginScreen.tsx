"use client";

import { authPathFor, currentNext } from "@/lib/auth/authPaths";
import { KakaoSymbol, NaverSymbol } from "./SocialLogos";
import { useState } from "react";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import {
  signInWithEmail,
  signInWithOAuth,
  sendSignupOtp,
  verifySignupOtp,
  finishSignup,
  checkEmailAvailable,
  requestPasswordReset,
  confirmPasswordReset,
} from "@/lib/supabase/authClient";
import { openAddressSearch } from "@/lib/address/daumPostcode";
import SiteFooter from "@/components/SiteFooter";
import LandingScreen from "./LandingScreen";

// 로그인 전 화면들. 2026-09-28: owner가 전달한 디자인 시안(ssol-app-handoff.md)에 따라
// "첫 화면"을 로그인 폼이 없는 랜딩(LandingScreen.tsx)으로 바꾸고, 로그인은 그 화면의
// CTA를 눌러야 나오는 별도 화면으로 분리했다(예전엔 로그인/회원가입 탭이 한 화면에 있었음).
// 회원가입 화면은 ssolwellnesshouse.com 실제 가입 화면(이름·생년월일 입력 → 인증번호 받기 →
// 인증번호+비밀번호 입력 → 약관 동의 → 가입 완료)과 같은 구조로 맞췄다 (2026-09-23) — 시안
// 문서도 "회원가입은 항목·순서·문구 변경 없음"이라고 명시해서 그대로 둔다.
// 휴대폰 인증은 SMS 발송 업체 연동이 아직 없어(PLAN.md 7-9 참고) 이메일 인증번호만 지원한다.
type Mode = "landing" | "signin" | "signup" | "reset";
type ResetStep = "request" | "confirm";

// 2026-09-26: 카카오/네이버 로그인은 Supabase 쪽 설정이 끝나기 전까지 화면에서 숨긴다(코드는 유지).
// 새 디자인 시안에도 카카오 버튼이 들어있지만, 이 결정은 아직 안 바뀌었으므로 같은 플래그로 가린다.
// 2026-09-28: 카카오/네이버를 각각 독립된 플래그로 분리하고 둘 다 켠다 — 네이버는 Supabase
// 커스텀 provider(custom:naver) 등록을, 카카오는 Supabase 기본 provider 설정을 각각 마친
// 뒤, 실제로 버튼을 눌러 두 곳 다 진짜 로그인 도메인(nid.naver.com / accounts.kakao.com)까지
// 정상적으로 넘어가는 것까지 확인하고 owner 확인 후 켰다.
export const SHOW_KAKAO_LOGIN = true;
// 2026-09-28에 owner 요청으로 숨겼다가, 2026-10-10 owner 요청("네이버 로그인 살려주세요")으로 다시 켠다.
// 켜기 전에 Supabase 커스텀 provider(custom:naver)가 여전히 nid.naver.com 로그인 화면까지 연결되는 것을 확인했다.
export const SHOW_NAVER_LOGIN = true;

// initialMode="signup"이면 /signup 주소 전용 화면이라 랜딩을 건너뛰고 바로 가입 화면부터
// 보여준다. 그 외(기본값 "landing")에서는 첫 화면 → 로그인 → (필요시) 비밀번호 재설정 순.
export default function LoginScreen({
  onLoggedIn,
  initialMode = "landing",
  landingExtra,
}: {
  onLoggedIn: () => void;
  initialMode?: "landing" | "signin" | "signup" | "reset";
  landingExtra?: React.ReactNode; // 첫 화면 랜딩 맨 아래(주소·연락처 밑)에만 붙는다
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [mode, setMode] = useState<Mode>(initialMode);

  // 2026-09-28 시안: "로그인 성공 시 채팅으로 이동"(첫 화면 CTA가 "지금 대화를 시작하세요"라서).
  // 다만 AuthGate는 /pricing·/report/[id] 같은 다른 화면에서도 재사용되므로, 루트 화면("/")에서
  // 로그인했을 때만 채팅으로 보내고, 다른 화면에서 로그인한 경우엔 원래 있던 화면을 그대로 보여준다.
  function afterLogin() {
    if (pathname === "/") router.push("/chat");
    else onLoggedIn();
  }

  // 로그인
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // 회원가입 — 2026-09-25 owner 요청: 이메일 쓰고 중복확인한 다음 바로 인증번호를 받을 수
  // 있도록, 이메일 입력칸 바로 아래에서 인증번호를 받고 확인하게 한 화면 안에 합쳤다
  // (이전엔 "정보 입력" 화면과 "인증번호+비밀번호" 화면이 완전히 분리돼 있었음).
  const [otpSent, setOtpSent] = useState(false);
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [addressDetail, setAddressDetail] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeSensitive, setAgreeSensitive] = useState(false);
  const [agreeMarketing, setAgreeMarketing] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  // 비밀번호 찾기 (2026-09-25)
  const [resetStep, setResetStep] = useState<ResetStep>("request");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetDone, setResetDone] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // 2026-11-25 대표님 "화면 바꾸면 무조건 링크 나눠": 첫 화면·로그인·비밀번호 재설정·회원가입은 각자 주소(lib/auth/authPaths.ts).
  // 화면을 바꾸면 그 주소로 이동하고, 로그인이 필요한 화면에서 왔으면 ?next=로 돌아갈 곳을 들고 간다.
  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
    try {
      router.push(authPathFor(next, currentNext(window.location.pathname, window.location.search)));
    } catch {
      /* 주소를 못 바꿔도 화면은 바뀐다 */
    }
  }

  function backToResetRequest() {
    setResetStep("request");
    setResetCode("");
    setResetPassword("");
    setError(null);
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    if (!resetEmail.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    const result = await requestPasswordReset(resetEmail.trim());
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "인증번호 발송에 실패했어요.");
      return;
    }
    setResetStep("confirm");
  }

  const resetPasswordChecks = {
    length: resetPassword.length >= 8,
    upper: /[A-Z]/.test(resetPassword),
    special: /[^A-Za-z0-9]/.test(resetPassword),
  };
  const resetPasswordValid = resetPasswordChecks.length && resetPasswordChecks.upper && resetPasswordChecks.special;
  const canConfirmReset = resetCode.trim().length > 0 && resetPasswordValid;

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (!canConfirmReset || submitting) return;
    setSubmitting(true);
    setError(null);
    const result = await confirmPasswordReset(resetEmail.trim(), resetCode.trim(), resetPassword);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "비밀번호 재설정에 실패했어요.");
      return;
    }
    setResetDone(true);
  }

  async function handleSignin(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    // 2026-09-28 디자인 시안: 로그인 버튼은 입력 전에도 항상 navy로 보이게 하고(회색 비활성
    // 버튼 지양), 값 검증은 여기 제출 시점에만 한다 — 버튼 자체를 disabled로 두지 않는다.
    if (!email.trim() || !password) {
      setError("이메일과 비밀번호를 입력해주세요.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await signInWithEmail(email.trim(), password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "문제가 생겼어요. 다시 시도해주세요.");
      return;
    }
    afterLogin();
  }

  async function handleOAuth(provider: "kakao" | "naver") {
    setError(null);
    const result = await signInWithOAuth(provider);
    if (!result.ok) setError(result.error ?? "로그인 중 문제가 생겼어요.");
    // 성공하면 페이지가 provider 로그인 화면으로 이동하므로 여기서 할 일이 없다.
  }

  async function handleAddressSearch() {
    try {
      const result = await openAddressSearch();
      setAddress(`(${result.zonecode}) ${result.address}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "주소 검색을 열지 못했어요.");
    }
  }

  // 이메일 입력칸 바로 아래 "인증번호 받기" 버튼 — 이메일만 있으면 바로 누를 수 있다(이름·
  // 생년월일·약관 동의는 아래에서 마저 채우고 마지막에 "가입 완료"에서 한꺼번에 확인한다).
  async function handleSendOtp() {
    if (!signupEmail.trim() || submitting) return;
    setSubmitting(true);
    setError(null);

    // 2026-09-25 owner 요청: 이미 가입된 이메일이면 가입을 막는다.
    const availability = await checkEmailAvailable(signupEmail.trim());
    if (!availability.available) {
      setSubmitting(false);
      setError("이미 가입된 이메일이에요. 로그인해주세요.");
      return;
    }

    const result = await sendSignupOtp(signupEmail.trim(), { display_name: name.trim(), birth_date: birthDate });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "인증번호 발송에 실패했어요.");
      return;
    }
    setNotice(null);
    setOtpSent(true);
  }

  const passwordChecks = {
    length: signupPassword.length >= 8,
    upper: /[A-Z]/.test(signupPassword),
    special: /[^A-Za-z0-9]/.test(signupPassword),
  };
  const passwordValid = passwordChecks.length && passwordChecks.upper && passwordChecks.special;
  const canCompleteSignup =
    name.trim() && birthDate && agreeTerms && agreeSensitive && otpSent && otpCode.trim().length > 0 && passwordValid;

  async function handleCompleteSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!canCompleteSignup || submitting) return;
    setSubmitting(true);
    setError(null);
    const verify = await verifySignupOtp(signupEmail.trim(), otpCode.trim());
    if (!verify.ok) {
      setSubmitting(false);
      setError(verify.error ?? "인증에 실패했어요.");
      return;
    }
    const finish = await finishSignup({
      password: signupPassword,
      displayName: name.trim(),
      birthDate,
      nickname: nickname.trim(),
      phone: phone.trim(),
      address: addressDetail.trim() ? `${address} ${addressDetail.trim()}` : address,
      marketingConsent: agreeMarketing,
    });
    setSubmitting(false);
    if (!finish.ok) {
      setError(finish.error ?? "가입 완료 중 문제가 생겼어요.");
      return;
    }
    onLoggedIn();
  }

  if (mode === "landing") {
    return <LandingScreen onStart={() => switchMode("signin")} extra={landingExtra} />;
  }

  return (
    // 2026-09-28 버그 수정(반복 신고됨: "이름 쓰는 화면이 자꾸 잘려"): items-center로 세로
    // 가운데 정렬해두면, 내용이 화면보다 길 때 브라우저가 넘치는 위쪽(제목·뒤로가기 등)으로는
    // 스크롤을 허용하지 않는 CSS 특성이 있어서 — 특히 회원가입처럼 긴 폼에서 위쪽이 항상
    // 잘려 보였다. items-start로 위에서부터 쌓이게 바꿔서 어떤 화면 높이에서도 스크롤만
    // 하면 전체 내용에 닿을 수 있게 한다.
    // 2026-11-25 대표님: 첫 화면에서 쏘웰라로 들어가는 이 화면(로그인·가입·비밀번호 재설정)도 밤하늘 테마 색 + 흰 로고.
    <div className="ssol-night ssol-sky flex h-dvh w-full items-start justify-center overflow-y-auto px-6 py-10">
      <div className="w-full max-w-xs">
        {/* 2026-09-28 재확인 중 발견: 랜딩/앱 헤더는 새 로고로 바꿨는데 이 화면(로그인/회원가입/
            비밀번호 재설정 카드)만 옛 흰 박스 로고(logo.jpg)가 그대로 남아있었다 — 놓친 부분이라
            같은 물결 심볼로 통일한다. 실제 비율(440:117)대로 너비만 지정, 높이는 auto. */}
        <Image src="/logo-mark-white.png" alt="쏠 웰니스 하우스" width={84} height={22} className="mx-auto h-auto w-[84px]" />

        <div className="mt-8 rounded-2xl bg-white p-5 shadow-sm">
          <button
            type="button"
            onClick={() => {
              if (mode === "reset" && resetStep === "confirm") backToResetRequest();
              else if (mode === "reset") switchMode("signin"); // 비밀번호 재설정의 뒤로가기는 로그인 화면으로
              else switchMode("landing");
            }}
            className="mb-3 text-[13px] text-slate-500"
          >
            ← 뒤로
          </button>

          {mode === "signin" && (
            <>
              <p className="mb-4 font-serif text-[17px] font-bold text-foreground">로그인하고 쏘웰라 AI와 이야기해요</p>

              <form onSubmit={handleSignin} className="flex flex-col gap-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="이메일"
                  autoComplete="email"
                  className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="비밀번호"
                  autoComplete="current-password"
                  className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
                />
                {error && <p className="text-[13px] text-red-600">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-1 h-11 rounded-xl bg-navy text-sm font-medium text-white disabled:opacity-70"
                >
                  {submitting ? "확인하는 중…" : "로그인"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email.trim());
                    setResetStep("request");
                    setResetDone(false);
                    switchMode("reset");
                  }}
                  className="mt-1 text-center text-[12px] text-slate-500 underline underline-offset-2"
                >
                  비밀번호를 잊으셨나요?
                </button>
              </form>

              {(SHOW_KAKAO_LOGIN || SHOW_NAVER_LOGIN) && (
                <>
              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-line" />
                <span className="text-[12px] text-slate-400">또는</span>
                <div className="h-px flex-1 bg-line" />
              </div>

              <div className="flex flex-col gap-2">
                {SHOW_KAKAO_LOGIN && (
                  <button
                    type="button"
                    onClick={() => handleOAuth("kakao")}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-sm font-medium text-[#191600]"
                  >
                    <KakaoSymbol />
                    카카오로 로그인
                  </button>
                )}
                {SHOW_NAVER_LOGIN && (
                  <button
                    type="button"
                    onClick={() => handleOAuth("naver")}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#03C75A] text-sm font-medium text-white"
                  >
                    <NaverSymbol />
                    네이버로 로그인
                  </button>
                )}
              </div>
                </>
              )}

              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="mt-4 block w-full text-center text-[12px] text-slate-500"
              >
                계정이 없으신가요? <span className="text-navy underline underline-offset-2">회원가입하기</span>
              </button>
            </>
          )}

          {mode === "signup" && (
            <div className="flex flex-col gap-2.5">
              {/* 2026-09-28 owner 요청: 회원가입 화면 맨 위에 카카오로 바로 시작할 수 있는
                  지름길을 둔다 — 이메일 가입 절차 전체를 안 거쳐도 되는 사람들을 위한 것. */}
              {SHOW_KAKAO_LOGIN && (
                <button
                  type="button"
                  onClick={() => handleOAuth("kakao")}
                  className="mb-1 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-sm font-medium text-[#191600]"
                >
                  <KakaoSymbol />
                  10초만에 카카오로 로그인하기
                </button>
              )}
              {/* 2026-10-11 owner 요청: 카카오 지름길 아래에 네이버도 같은 모양으로. */}
              {SHOW_NAVER_LOGIN && (
                <button
                  type="button"
                  onClick={() => handleOAuth("naver")}
                  className="mb-1 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#03C75A] text-sm font-medium text-white"
                >
                  <NaverSymbol />
                  10초만에 네이버로 로그인하기
                </button>
              )}

              <form onSubmit={handleCompleteSignup} className="flex flex-col gap-2.5">
                <p className="font-serif text-[17px] font-bold text-foreground">계정 만들기</p>
                <p className="mb-1 text-[13px] text-slate-500">본인 확인 후 가입할게요</p>

                <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="이름 (실명)"
                autoComplete="name"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
              />
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="닉네임 (선택, 비우면 이름이 표시돼요)"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
              />
              {/* 2026-09-28 owner 피드백(추가정보 입력 화면에서 동일 문제 발견): date input은
                  placeholder가 없어서 iOS에서 빈 칸도 흐린 기본 날짜 형식으로 보여 "이미
                  채워진 값"처럼 오해하기 쉬웠다 — 눈에 보이는 라벨을 붙인다. */}
              <div className="flex flex-col gap-1">
                <label htmlFor="signup-birth-date" className="text-[12px] font-medium text-slate-500">
                  생년월일
                </label>
                <input
                  id="signup-birth-date"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                  className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] text-foreground outline-none focus:border-navy"
                />
              </div>

              {/* 2026-09-25 owner 요청: 이메일 쓰고 중복확인한 다음 바로 인증번호를 받을 수
                  있도록, 버튼을 이메일 입력칸 바로 아래로 옮겼다. 이메일을 바꾸면 이미 받은
                  인증번호는 무효가 되므로 다시 받아야 한다는 걸 알 수 있게 상태를 초기화한다. */}
              <input
                type="email"
                value={signupEmail}
                onChange={(e) => {
                  setSignupEmail(e.target.value);
                  if (otpSent) {
                    setOtpSent(false);
                    setOtpCode("");
                  }
                }}
                placeholder="이메일"
                autoComplete="email"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
              />
              {!otpSent ? (
                <button
                  type="button"
                  onClick={() => void handleSendOtp()}
                  disabled={!signupEmail.trim() || submitting}
                  className="h-11 rounded-xl bg-navy text-sm font-medium text-white disabled:opacity-40"
                >
                  {submitting ? "발송하는 중…" : "인증번호 받기"}
                </button>
              ) : (
                <div className="flex flex-col gap-1.5 rounded-xl border border-line p-2.5">
                  <p className="text-[12px] text-slate-500">{signupEmail}로 인증번호를 보내드렸어요.</p>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="인증번호"
                    className="h-10 rounded-lg border border-line bg-background px-3 text-[14px] tracking-widest outline-none focus:border-navy"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSendOtp()}
                    disabled={submitting}
                    className="self-start text-[12px] text-navy underline"
                  >
                    인증번호 다시 받기
                  </button>
                </div>
              )}

              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="휴대전화번호 (선택)"
                autoComplete="tel"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
              />
              <p className="text-[12px] text-slate-400">휴대폰 번호 인증은 준비 중이에요. 지금은 이메일로 가입해주세요.</p>

              {/* 2026-09-28 버그 수정(좁은 화면에서 재현됨, 320px): flex 안의 input은 기본
                  min-width가 내용 기준(auto)이라 flex-1을 줘도 일정 너비 밑으로는 줄어들지
                  않는다 — 그래서 "주소 검색" 버튼이 화면 밖으로 밀려났다. min-w-0으로 실제로
                  줄어들 수 있게 한다. */}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={address}
                  readOnly
                  placeholder="주소 (선택)"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-background px-4 text-[15px] text-foreground outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAddressSearch()}
                  className="h-11 shrink-0 rounded-xl border border-navy px-3 text-[13px] font-medium text-navy"
                >
                  주소 검색
                </button>
              </div>
              {address && (
                <input
                  type="text"
                  value={addressDetail}
                  onChange={(e) => setAddressDetail(e.target.value)}
                  placeholder="상세주소 (동/호수 등)"
                  className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
                />
              )}

              <input
                type="password"
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="비밀번호"
                autoComplete="new-password"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
              />
              <ul className="flex flex-col gap-0.5 text-[12px] leading-5">
                <li className={passwordChecks.length ? "text-navy" : "text-slate-400"}>
                  {passwordChecks.length ? "●" : "○"} 8자 이상
                </li>
                <li className={passwordChecks.upper ? "text-navy" : "text-slate-400"}>
                  {passwordChecks.upper ? "●" : "○"} 대문자 1자 이상
                </li>
                <li className={passwordChecks.special ? "text-navy" : "text-slate-400"}>
                  {passwordChecks.special ? "●" : "○"} 특수문자 1자 이상
                </li>
              </ul>

              <label className="mt-1 flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>
                  <a href="/legal#privacy" target="_blank" rel="noreferrer" className="text-navy underline">
                    개인정보 처리방침
                  </a>
                  과{" "}
                  <a href="/legal#terms" target="_blank" rel="noreferrer" className="text-navy underline">
                    이용약관
                  </a>
                  , 일부 개인 데이터의 국외이전에 동의합니다. (필수)
                </span>
              </label>
              <label className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <input
                  type="checkbox"
                  checked={agreeSensitive}
                  onChange={(e) => setAgreeSensitive(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>
                  테스트 응답 등{" "}
                  <a href="/legal#sensitive" target="_blank" rel="noreferrer" className="text-navy underline">
                    민감정보의 수집·이용
                  </a>
                  에 동의합니다. (필수)
                </span>
              </label>
              <label className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <input
                  type="checkbox"
                  checked={agreeMarketing}
                  onChange={(e) => setAgreeMarketing(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>(선택) 마케팅 정보 활용에 동의합니다.</span>
              </label>

              {error && <p className="text-[13px] text-red-600">{error}</p>}
              {notice && <p className="text-[13px] text-navy">{notice}</p>}
              <button
                type="submit"
                disabled={!canCompleteSignup || submitting}
                className="mt-1 h-11 rounded-xl bg-navy text-sm font-medium text-white disabled:opacity-40"
              >
                {submitting ? "확인하는 중…" : "가입 완료"}
              </button>
              </form>
            </div>
          )}

          {mode === "reset" && resetDone && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <p className="text-[15px] font-medium text-foreground">비밀번호가 바뀌었어요.</p>
              <p className="text-[13px] text-slate-500">새 비밀번호로 다시 로그인해주세요.</p>
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="mt-1 h-11 w-full rounded-xl bg-navy text-sm font-medium text-white"
              >
                로그인하러 가기
              </button>
            </div>
          )}

          {mode === "reset" && !resetDone && resetStep === "request" && (
            <form onSubmit={handleRequestReset} className="flex flex-col gap-2.5">
              <p className="text-[16px] font-medium text-foreground">비밀번호 재설정</p>
              <p className="mb-1 text-[13px] leading-5 text-slate-500">
                가입할 때 쓴 이메일로 인증번호를 보내드려요. 이메일 자체를 잊으셨다면 비밀번호로는 찾을 수 없어요 —
                고객센터로 문의해주세요.
              </p>
              <input
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="가입한 이메일"
                autoComplete="email"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
              />
              {error && <p className="text-[13px] text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={!resetEmail.trim() || submitting}
                className="mt-1 h-11 rounded-xl bg-navy text-sm font-medium text-white disabled:opacity-40"
              >
                {submitting ? "발송하는 중…" : "인증번호 받기"}
              </button>
            </form>
          )}

          {mode === "reset" && !resetDone && resetStep === "confirm" && (
            <form onSubmit={handleConfirmReset} className="flex flex-col gap-2.5">
              <p className="text-[16px] font-medium text-foreground">인증번호와 새 비밀번호를 입력해주세요</p>
              <p className="mb-1 text-[13px] text-slate-500">{resetEmail}로 보내드렸어요.</p>
              <input
                type="text"
                inputMode="numeric"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="인증번호"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] tracking-widest outline-none focus:border-navy"
              />
              <input
                type="password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                placeholder="새 비밀번호"
                autoComplete="new-password"
                className="h-11 rounded-xl border border-line bg-background px-4 text-[15px] outline-none focus:border-navy"
              />
              <ul className="flex flex-col gap-0.5 text-[12px] leading-5">
                <li className={resetPasswordChecks.length ? "text-navy" : "text-slate-400"}>
                  {resetPasswordChecks.length ? "●" : "○"} 8자 이상
                </li>
                <li className={resetPasswordChecks.upper ? "text-navy" : "text-slate-400"}>
                  {resetPasswordChecks.upper ? "●" : "○"} 대문자 1자 이상
                </li>
                <li className={resetPasswordChecks.special ? "text-navy" : "text-slate-400"}>
                  {resetPasswordChecks.special ? "●" : "○"} 특수문자 1자 이상
                </li>
              </ul>
              {error && <p className="text-[13px] text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={!canConfirmReset || submitting}
                className="mt-1 h-11 rounded-xl bg-navy text-sm font-medium text-white disabled:opacity-40"
              >
                {submitting ? "확인하는 중…" : "비밀번호 변경"}
              </button>
            </form>
          )}
        </div>

        <SiteFooter />
      </div>
    </div>
  );
}
