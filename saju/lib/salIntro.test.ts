import { test } from "node:test";
import assert from "node:assert/strict";
import { salIntroLines, REPRESENTATIVE_SALS } from "./salIntro.ts";

test("대표 살은 '이름(쉬운 이름)' 형식, 데이터에 없는 살은 빠진다", () => {
  const lines = salIntroLines([
    { 살: "도화", 쉬운_이름: "사람을 끄는 힘" },
    { 살: "역마", 쉬운_이름: "이동하는 힘" },
  ]);
  assert.deepEqual(lines, ["도화살(사람을 끄는 힘)", "역마살(이동하는 힘)"]);
  assert.ok(REPRESENTATIVE_SALS.length >= 3);
});
