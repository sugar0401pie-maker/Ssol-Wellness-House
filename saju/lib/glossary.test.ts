import { test } from "node:test";
import assert from "node:assert/strict";
import { glossaryLines } from "./glossary.ts";

const terms = [
  { key: "정인", note: "공부, 자격증, 문서, 나를 챙겨 주는 어른을 뜻해요." },
  { key: "비견", note: "나와 똑같은 기운이에요." },
  { key: "상관", note: "날카롭게 말하고 틀을 바꾸려는 힘이에요." },
];
const sals = [
  { 살: "장성", 쉬운_이름: "무리의 중심에서 이끄는 힘" },
  { 살: "천을귀인", 쉬운_이름: "도움을 받는 운" },
  { 살: "도화", 쉬운_이름: "사람을 끄는 힘" },
];
const common = ["강함: 같은 살 글자가 2개 이상", "충(부딪힘): 두 글자가 정면으로 부딪혀", "달은 절기 기준이에요(예: 2월은 2월 4일 입춘부터)."];

test("나온 용어만, 자리 → 기운 이름 → 살 순서", () => {
  const lines = glossaryLines("사람을 대할 때, 처음… (정인)\n일할 때, 속으로는(일주의 글자, 비견)\n장성살은 … 천을귀인은 …\n겉으로는(월주의 글자, 정인)", terms, sals, common);
  assert.equal(lines[0].startsWith("월주"), true);
  assert.equal(lines[1].startsWith("일주"), true);
  assert.deepEqual(lines.slice(2).map((l) => l.split(":")[0]), ["비견", "정인", "장성살", "천을귀인"]);
});

test("다른 낱말 속에 섞인 것은 잡지 않는다", () => {
  assert.deepEqual(glossaryLines("상관없이 확장성이 커요. 충분히 쉬어요. 3월에 봐요.", terms, sals, common), []);
});

test("살 이름은 '○○살'이나 괄호 안 이름으로", () => {
  assert.deepEqual(glossaryLines("관심을 받아요(도화).", terms, sals, common), ["도화살: 사람을 끄는 힘"]);
});

test("공통 줄은 그 말이 나올 때만", () => {
  const lines = glossaryLines("귀문관 (강함) · 6월(좋은 달) · 월지 충(직장 흔들림)", terms, sals, common);
  assert.equal(lines.length, 3);
});

test("빈 글이면 빈 목록", () => {
  assert.deepEqual(glossaryLines("", terms, sals, common), []);
});
