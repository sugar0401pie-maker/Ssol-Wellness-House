import { test } from "node:test";
import assert from "node:assert/strict";
import { birthFromSaved } from "./lastBirth.ts";

test("저장된 입력이 있으면 그대로", () => {
  const b = { calendar: "음력", year: 1993, month: 2, day: 14, timeKnown: false, hour: 12, minute: 0, timeSlot: "밤(22~6시)", region: "부산", gender: "남성" };
  assert.deepEqual(birthFromSaved(b, null), b);
});

test("예전 결과는 엔진 입력에서 되돌린다", () => {
  assert.deepEqual(birthFromSaved(null, { year: 1996, month: 4, day: 1, hour: 10, minute: 17, gender: "female", isLunar: false, isLeapMonth: false, longitude: 126.98 }), {
    calendar: "양력", year: 1996, month: 4, day: 1, timeKnown: true, hour: 10, minute: 17, timeSlot: null, region: "서울", gender: "여성",
  });
  assert.equal(birthFromSaved(null, { year: 1996, month: 4, day: 1, hour: null, isLunar: true, isLeapMonth: true })?.calendar, "음력(윤달)");
  assert.equal(birthFromSaved(null, null), null);
});
