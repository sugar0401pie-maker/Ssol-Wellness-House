import type { BirthInput } from "./types";
import { REGIONS } from "./regions.ts";

// 다른 테스트로 넘어갈 때 생년월일·태어난 시간·지역·성별을 다시 적지 않게(대표님 2026-11-30).
// 이 계정의 가장 최근 사주 결과에서 입력값을 되살린다. 새 결과는 입력 그대로(report.birth), 예전 결과는 엔진 입력(page.input)에서 되돌린다.
// 순수 함수 — 시험: lastBirth.test.ts
const CALENDARS = ["양력", "음력", "음력(윤달)"];
const GENDERS = ["여성", "남성", "선택 안 함"];

export function birthFromSaved(saved: unknown, input: unknown): BirthInput | null {
  const s = saved as Partial<BirthInput> | null;
  if (s && CALENDARS.includes(String(s.calendar)) && Number.isInteger(s.year) && Number.isInteger(s.month) && Number.isInteger(s.day) && GENDERS.includes(String(s.gender))) {
    return {
      calendar: s.calendar as BirthInput["calendar"],
      year: s.year!,
      month: s.month!,
      day: s.day!,
      timeKnown: s.timeKnown === true,
      hour: Number(s.hour) || 0,
      minute: Number(s.minute) || 0,
      timeSlot: typeof s.timeSlot === "string" ? s.timeSlot : null,
      region: typeof s.region === "string" ? s.region : null,
      gender: s.gender as BirthInput["gender"],
    };
  }
  const i = input as { year?: number; month?: number; day?: number; hour?: number | null; minute?: number; gender?: string | null; isLunar?: boolean; isLeapMonth?: boolean; longitude?: number } | null;
  if (!i || !Number.isInteger(i.year) || !Number.isInteger(i.month) || !Number.isInteger(i.day)) return null;
  const timeKnown = i.hour !== null && i.hour !== undefined;
  return {
    calendar: i.isLeapMonth ? "음력(윤달)" : i.isLunar ? "음력" : "양력",
    year: i.year!,
    month: i.month!,
    day: i.day!,
    timeKnown,
    hour: timeKnown ? Number(i.hour) : 12,
    minute: timeKnown ? Number(i.minute) || 0 : 0,
    timeSlot: timeKnown ? null : "전혀 몰라요",
    region: REGIONS.find((r) => r.longitude === i.longitude)?.name ?? null,
    gender: i.gender === "female" ? "여성" : i.gender === "male" ? "남성" : "선택 안 함",
  };
}
