import { test } from "node:test";
import assert from "node:assert/strict";
import { salIntroLines, salIntroSentence, REPRESENTATIVE_SALS } from "./salIntro.ts";

test("대표 살은 '이름(쉬운 이름)' 형식, 데이터에 없는 살은 빠진다", () => {
  const lines = salIntroLines([
    { 살: "도화", 쉬운_이름: "사람을 끄는 힘" },
    { 살: "역마", 쉬운_이름: "이동하는 힘" },
  ]);
  assert.deepEqual(lines, ["도화살(사람을 끄는 힘)", "역마살(이동하는 힘)"]);
  assert.ok(REPRESENTATIVE_SALS.length >= 3);
});

test("대표적인 살 줄글", () => {
  const m = [{ 살: "도화", 쉬운_이름: "사람을 끄는 힘" }, { 살: "역마", 쉬운_이름: "이동하는 힘" }];
  assert.equal(salIntroSentence(m), "대표적인 살로는 사람을 끄는 힘인 도화살, 이동하는 힘인 역마살 등이 있어요.");
  assert.equal(salIntroSentence([]), "");
});
