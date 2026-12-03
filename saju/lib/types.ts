import type { TestSlug } from "./tests";

// 입력 화면(/birth)에서 모으는 값. 생년월일은 사주 계산에만 쓰고 공유 그림·상담 대화에 넣지 않는다.
export type BirthInput = {
  calendar: "양력" | "음력" | "음력(윤달)";
  year: number;
  month: number;
  day: number;
  timeKnown: boolean;
  hour: number;
  minute: number;
  timeSlot: string | null; // 시간을 모를 때 "오전(6~12시)" … "전혀 몰라요"
  region: string | null;
  gender: "여성" | "남성" | "선택 안 함";
};

// 엔진(report.buildPage)이 돌려주는 결과. 키가 많아 필요한 곳에서 좁혀 쓴다(engine/05_예시/example_result_1996.json 참고).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SajuPage = Record<string, any> & { test: string; stop?: boolean };

export type StoredResult = {
  id: string;
  slug: TestSlug;
  createdAt: string;
  nickname: string;
  worry: string;
  page: SajuPage; // 4쪽부터의 내용은 결제 전에는 화면으로 보내지 않는다(서버에서 거름)
  paid: boolean;
  paidAt: string | null;
  safetyLevel: "none" | "watch" | "urgent";
  timeNote: string;
  // 쏘웰라로 넘기는 작심삼일 다섯 칸(lib/challenge.ts). Supabase로 옮길 때 report.challenge에 그대로 넣는다.
  challenge: import("./challenge").HandoffChallenge | null;
  // 진행 중인 카카오페이 결제(준비 → 승인 사이). 로컬 파일 저장소에서만 여기 들어가고, Supabase에서는 칸으로 둔다.
  pending?: PendingPayment | null;
  // 로그인한 계정(쏘웰라·타로와 같은 Supabase 계정). 테스트는 로그인해야 시작하므로 새 결과에는 늘 들어간다(owner 2026-11-28).
  userId?: string | null;
  // 입력한 생년월일 그대로(다른 테스트로 넘어갈 때 다시 채우기용, 2026-11-30). 예전 결과에는 없다.
  birth?: BirthInput | null;
  // 광고 소재(utm, 대표님 2026-12-03 관리자 화면). 광고 주소로 들어와 30일 안에 만든 결과만.
  utm?: import("./admin/utm").Utm | null;
};

export type PendingPayment = { orderId: string; tid: string; amount: number };
