"use client";
// 입력 화면 사이에서 값을 들고 다니는 임시 저장(브라우저 탭이 닫히면 사라지는 sessionStorage).
// 화면마다 주소가 따로 있어서(/welcome → /birth → /worry …) 값을 서버에 바로 보내지 않고 여기 모았다가
// 계산 화면에서 한 번에 보낸다. 생년월일은 4가지 테스트가 같이 쓴다(ui_copy.intro.other_tests_note).
// 이전 결과는 로그인한 계정에 저장된다(/results) — 이 기기에는 남기지 않는다(owner 2026-11-28 로그인 연결).
import type { BirthInput } from "@/lib/types";

export type FollowupView = {
  intro: string | null;
  question: { key: string; ask: string; options: { id: string; label: string }[] };
};

export type Draft = {
  nickname?: string;
  firstTimer?: string | null;
  birth?: BirthInput;
  ageOk?: boolean;
  worry?: string;
  answers?: { q: string; id: string }[];
  followup?: FollowupView | null;
  safetyToken?: string | null; // 서버가 서명한 고민 글 AI 안전 분류(다음 단계에서 다시 부르지 않게)
};

const KEY = "saju.draft";

export function readDraft(): Draft {
  try {
    return JSON.parse(window.sessionStorage.getItem(KEY) || "{}") as Draft;
  } catch {
    return {};
  }
}

export function saveDraft(patch: Partial<Draft>): Draft {
  const next = { ...readDraft(), ...patch };
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 저장소를 못 쓰는 브라우저 — 화면 안에서만 이어진다 */
  }
  return next;
}

